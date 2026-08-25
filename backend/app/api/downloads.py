import csv
import io
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.import_job import ImportJob, JobStatus
from app.models.import_record import ImportRecord

router = APIRouter(prefix="/api/imports", tags=["Downloads"])


@router.get(
    "/{job_id}/download",
    summary="Download validated records as CSV",
    description="Export and download all valid records from an import job as a clean CSV file with headers: name, email, phone, company, city.",
    responses={
        200: {
            "content": {"text/csv": {}},
            "description": "Clean CSV containing only validated rows.",
        },
        400: {
            "description": "No valid records available or job failed.",
            "content": {
                "application/json": {
                    "example": {"detail": "No valid records available to download for this job"}
                }
            },
        },
        404: {
            "description": "Import job not found.",
            "content": {
                "application/json": {
                    "example": {"detail": "Import job not found with ID: 7f6c2a2d-b530-4e4b-97c2-ecbb75d9e5b8"}
                }
            },
        },
    },
)
def download_valid_records(
    job_id: str,
    db: Session = Depends(get_db),
) -> Response:
    """
    Generates and returns a downloadable CSV containing only records that passed validation.
    """
    # 1. Verify job exists
    job_stmt = select(ImportJob).where(ImportJob.job_id == job_id)
    job = db.scalars(job_stmt).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Import job not found with ID: {job_id}",
        )

    # 2. Check job status
    if job.status == JobStatus.FAILED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot download records: Import job failed with error '{job.error_message or 'Unknown error'}'",
        )

    # 3. Query all valid records
    records_stmt = (
        select(ImportRecord)
        .where(ImportRecord.job_id == job_id, ImportRecord.is_valid.is_(True))
        .order_by(ImportRecord.row_number.asc())
    )
    valid_records = db.scalars(records_stmt).all()

    if not valid_records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid records available to download for this job",
        )

    # 4. Generate CSV content in memory
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(["name", "email", "phone", "company", "city"])

    for record in valid_records:
        writer.writerow([
            record.name or "",
            record.email or "",
            record.phone or "",
            record.company or "",
            record.city or "",
        ])

    csv_data = output.getvalue()
    download_filename = f"valid_{job.filename}" if not job.filename.startswith("valid_") else job.filename

    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{download_filename}"',
            "Content-Type": "text/csv; charset=utf-8",
        },
    )
