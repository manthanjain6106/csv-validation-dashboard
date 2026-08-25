import csv
import io
import math
import os
import tempfile
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.import_job import ImportJob, JobStatus
from app.models.import_record import ImportRecord
from app.schemas.import_schema import (
    ImportJobDetail,
    ImportJobSummary,
    ImportRecordResponse,
    ImportUploadResponse,
)
from app.services.csv_processor import process_csv_job
from app.utils.job_id import generate_job_id

router = APIRouter(prefix="/api/imports", tags=["Imports"])

REQUIRED_COLUMNS = ["name", "email", "phone", "company", "city"]


@router.post(
    "",
    response_model=ImportUploadResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Upload CSV file for background validation",
    description="Uploads a customer CSV file, validates file presence, format, and required headers, creates an import job with 'Pending' status, and dispatches background processing.",
    responses={
        202: {
            "description": "Upload accepted and background job queued.",
            "content": {
                "application/json": {
                    "example": {
                        "job_id": "7f6c2a2d-b530-4e4b-97c2-ecbb75d9e5b8",
                        "status": "Pending",
                        "filename": "customers.csv",
                        "message": "CSV upload accepted for background processing",
                    }
                }
            },
        },
        400: {
            "description": "Invalid file format, empty file, or missing required headers.",
            "content": {
                "application/json": {
                    "example": {"detail": "Missing required columns: email, company"}
                }
            },
        },
    },
)
async def upload_csv_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(..., description="CSV file to upload and validate"),
    db: Session = Depends(get_db),
) -> ImportUploadResponse:
    """
    Accepts CSV upload, validates format and header schema, creates job, and kicks off background processing.
    """
    # 1. Validate file presence and filename extension
    if not file or not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No file provided in the upload request",
        )

    clean_filename = os.path.basename(file.filename)
    if not clean_filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Only .csv files are supported",
        )

    # 2. Read file content safely
    try:
        content_bytes = await file.read()
    except Exception as read_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read uploaded file: {str(read_err)}",
        )

    if not content_bytes or len(content_bytes.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file is empty",
        )

    # 3. Decode header and validate required columns
    try:
        content_text = content_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            content_text = content_bytes.decode("latin-1")
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to decode file. Please provide a UTF-8 encoded CSV file",
            )

    reader = csv.reader(io.StringIO(content_text))
    try:
        raw_headers = next(reader)
    except StopIteration:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file is empty",
        )

    headers = [h.strip().lower() for h in raw_headers if h and h.strip()]
    missing_columns = [col for col in REQUIRED_COLUMNS if col not in headers]

    if missing_columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required columns: {', '.join(missing_columns)}",
        )

    # 4. Check that CSV contains at least one non-empty data row
    has_data_row = False
    for row in reader:
        if any(cell.strip() for cell in row):
            has_data_row = True
            break

    if not has_data_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file contains no data rows",
        )

    # 5. Save to temporary file for detached background processing
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".csv", mode="wb")
    try:
        temp_file.write(content_bytes)
        temp_file_path = temp_file.name
    finally:
        temp_file.close()

    # 6. Create ImportJob with initial status Pending
    job_id = generate_job_id()
    job = ImportJob(
        job_id=job_id,
        filename=clean_filename,
        file_size=len(content_bytes),
        status=JobStatus.PENDING.value,
        total_records=0,
        valid_records=0,
        invalid_records=0,
        duplicate_records=0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # 6. Schedule background task
    background_tasks.add_task(process_csv_job, job_id=job_id, temp_file_path=temp_file_path)

    return ImportUploadResponse(
        job_id=job.job_id,
        status=JobStatus(job.status),
        filename=job.filename,
        message="CSV upload accepted for background processing",
    )


@router.get(
    "",
    response_model=List[ImportJobSummary],
    summary="List all import jobs",
    description="Retrieve a list of all historical and current CSV import jobs, ordered by creation date descending. Returns an empty list if no jobs exist.",
)
def list_import_jobs(
    db: Session = Depends(get_db),
) -> List[ImportJobSummary]:
    """
    Returns all previous import jobs.
    If there are no imports, returns an empty list ([]).
    """
    stmt = select(ImportJob).order_by(desc(ImportJob.created_at))
    jobs = db.scalars(stmt).all()
    return list(jobs)


@router.get(
    "/{job_id}",
    response_model=ImportJobDetail,
    summary="Get import job details by job_id",
    description="Retrieve comprehensive metadata, execution status, and record summary statistics for a specific import job.",
    responses={
        404: {
            "description": "Import job not found",
            "content": {
                "application/json": {
                    "example": {"detail": "Import job not found with ID: 7f6c2a2d-b530-4e4b-97c2-ecbb75d9e5b8"}
                }
            },
        }
    },
)
def get_import_job(
    job_id: str,
    db: Session = Depends(get_db),
) -> ImportJobDetail:
    """
    Returns one import job and its summary metrics.
    Raises 404 if the job_id does not exist.
    """
    stmt = select(ImportJob).where(ImportJob.job_id == job_id)
    job = db.scalars(stmt).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Import job not found with ID: {job_id}",
        )
    return job


@router.get(
    "/{job_id}/records",
    response_model=List[ImportRecordResponse],
    summary="Get records belonging to an import job",
    description="Retrieve paginated raw CSV customer records with optional search, status filtering, and pagination metadata in response headers.",
    responses={
        404: {
            "description": "Import job not found",
            "content": {
                "application/json": {
                    "example": {"detail": "Import job not found with ID: 7f6c2a2d-b530-4e4b-97c2-ecbb75d9e5b8"}
                }
            },
        }
    },
)
def get_import_records(
    job_id: str,
    response: Response,
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    limit: int = Query(50, ge=1, le=500, description="Maximum number of records to return per page"),
    search: Optional[str] = Query(None, description="Search term matching name, email, company, or city"),
    record_status: Optional[str] = Query(None, alias="status", description="Filter status: 'all', 'valid', or 'invalid'"),
    db: Session = Depends(get_db),
) -> List[ImportRecordResponse]:
    """
    Returns paginated records belonging to the requested job with optional search and status filtering.
    Sets pagination headers: X-Total-Count, X-Page, X-Limit, X-Total-Pages.
    Raises 404 if the job_id does not exist.
    """
    # 1. Verify parent job exists
    job_exists_stmt = select(ImportJob.id).where(ImportJob.job_id == job_id)
    if not db.scalars(job_exists_stmt).first():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Import job not found with ID: {job_id}",
        )

    # 2. Build base query
    base_stmt = select(ImportRecord).where(ImportRecord.job_id == job_id)

    # 3. Apply status filter
    if record_status and record_status.lower() == "valid":
        base_stmt = base_stmt.where(ImportRecord.is_valid.is_(True))
    elif record_status and record_status.lower() == "invalid":
        base_stmt = base_stmt.where(ImportRecord.is_valid.is_(False))

    # 4. Apply search query across customer data fields
    if search and search.strip():
        term = f"%{search.strip()}%"
        base_stmt = base_stmt.where(
            (ImportRecord.name.ilike(term))
            | (ImportRecord.email.ilike(term))
            | (ImportRecord.company.ilike(term))
            | (ImportRecord.city.ilike(term))
            | (ImportRecord.phone.ilike(term))
        )

    # 5. Count total filtered records
    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_count = db.scalar(count_stmt) or 0

    # 6. Apply pagination
    offset = (page - 1) * limit
    paginated_stmt = (
        base_stmt
        .order_by(ImportRecord.row_number.asc())
        .offset(offset)
        .limit(limit)
    )
    records = db.scalars(paginated_stmt).all()

    # 7. Set pagination metadata headers
    total_pages = math.ceil(total_count / limit) if total_count > 0 else 1
    response.headers["X-Total-Count"] = str(total_count)
    response.headers["X-Page"] = str(page)
    response.headers["X-Limit"] = str(limit)
    response.headers["X-Total-Pages"] = str(total_pages)

    return list(records)
