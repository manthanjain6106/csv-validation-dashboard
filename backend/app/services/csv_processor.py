import csv
from datetime import datetime, timezone
import json
import logging
import os
from typing import List, Optional, Set
from sqlalchemy import select

from app.database import SessionLocal
from app.models.import_job import ImportJob, JobStatus
from app.models.import_record import ImportRecord
from app.services.validator import validate_row

logger = logging.getLogger(__name__)


def process_csv_job(job_id: str, temp_file_path: str, session_factory=None) -> None:
    """
    Background worker task responsible for reading, parsing, validating,
    and persisting records from an uploaded CSV file.

    Executes in an isolated database session to prevent blocking HTTP workers
    or sharing request-scoped connections.
    """
    factory = session_factory or SessionLocal
    db = factory()
    try:
        # 1. Fetch the job record and transition status to Processing
        stmt = select(ImportJob).where(ImportJob.job_id == job_id)
        job = db.scalars(stmt).first()
        if not job:
            logger.error(f"Background worker could not find import job with ID: {job_id}")
            return

        job.status = JobStatus.PROCESSING.value
        db.commit()

        # 2. Open and parse CSV file
        total_records = 0
        valid_records = 0
        invalid_records = 0
        duplicate_records = 0
        seen_emails: Set[str] = set()
        records_to_insert: List[ImportRecord] = []

        with open(temp_file_path, mode="r", encoding="utf-8-sig", newline="") as f:
            reader = csv.reader(f)
            try:
                raw_headers = next(reader)
            except StopIteration:
                raw_headers = []

            # Normalize header mapping: lowercased and stripped column names
            headers = [h.strip().lower() for h in raw_headers]
            
            # Map column index for standard fields
            col_indices = {h: idx for idx, h in enumerate(headers) if h}

            for row_idx, row_values in enumerate(reader, start=1):
                # Construct dictionary for standard expected keys
                row_dict = {
                    "name": row_values[col_indices["name"]].strip() if "name" in col_indices and col_indices["name"] < len(row_values) else None,
                    "email": row_values[col_indices["email"]].strip() if "email" in col_indices and col_indices["email"] < len(row_values) else None,
                    "phone": row_values[col_indices["phone"]].strip() if "phone" in col_indices and col_indices["phone"] < len(row_values) else None,
                    "company": row_values[col_indices["company"]].strip() if "company" in col_indices and col_indices["company"] < len(row_values) else None,
                    "city": row_values[col_indices["city"]].strip() if "city" in col_indices and col_indices["city"] < len(row_values) else None,
                }

                # Validate row
                is_valid, validation_reasons, is_duplicate = validate_row(
                    row=row_dict,
                    seen_emails_in_file=seen_emails,
                )

                # Track duplicates
                if is_duplicate:
                    duplicate_records += 1

                # If email is non-empty, register in seen_emails for subsequent duplicate checks
                raw_email = row_dict.get("email")
                if raw_email:
                    seen_emails.add(raw_email.lower())

                if is_valid:
                    valid_records += 1
                else:
                    invalid_records += 1

                total_records += 1

                # Create ImportRecord preserving original raw values
                record = ImportRecord(
                    job_id=job_id,
                    row_number=row_idx,
                    name=row_dict.get("name"),
                    email=row_dict.get("email"),
                    phone=row_dict.get("phone"),
                    company=row_dict.get("company"),
                    city=row_dict.get("city"),
                    is_valid=is_valid,
                    validation_reasons=json.dumps(validation_reasons) if validation_reasons else None,
                )
                records_to_insert.append(record)

        # 3. Bulk save records and update job summary metrics
        if records_to_insert:
            db.add_all(records_to_insert)

        job.total_records = total_records
        job.valid_records = valid_records
        job.invalid_records = invalid_records
        job.duplicate_records = duplicate_records
        job.status = JobStatus.COMPLETED.value
        job.completed_at = datetime.now(timezone.utc)
        job.error_message = None

        db.commit()
        logger.info(
            f"Successfully processed import job {job_id}: {total_records} rows ({valid_records} valid, {invalid_records} invalid, {duplicate_records} duplicates)"
        )

    except Exception as exc:
        db.rollback()
        logger.exception(f"Unexpected error while processing import job {job_id}: {exc}")
        try:
            stmt = select(ImportJob).where(ImportJob.job_id == job_id)
            failed_job = db.scalars(stmt).first()
            if failed_job:
                failed_job.status = JobStatus.FAILED.value
                failed_job.error_message = str(exc)
                failed_job.completed_at = datetime.now(timezone.utc)
                db.commit()
        except Exception as update_err:
            logger.error(f"Failed to record failure status for job {job_id}: {update_err}")
    finally:
        db.close()
        # Clean up temporary disk file
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except OSError as cleanup_err:
                logger.warning(f"Could not remove temporary file {temp_file_path}: {cleanup_err}")
