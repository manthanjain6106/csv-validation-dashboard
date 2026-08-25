from datetime import datetime
import json
from typing import Any, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.import_job import JobStatus


class ImportUploadResponse(BaseModel):
    """
    Response returned immediately upon accepting a CSV upload.
    Contains the job_id for asynchronous polling.
    """
    job_id: str = Field(..., description="Unique UUID identifier for the import job")
    status: JobStatus = Field(JobStatus.PENDING, description="Initial job status (Pending)")
    filename: str = Field(..., description="Uploaded CSV filename")
    message: Optional[str] = Field("CSV upload accepted for background processing", description="User status message")

    model_config = ConfigDict(from_attributes=True)


class ImportJobSummary(BaseModel):
    """
    Summary response schema for CSV import jobs.
    Exposes key file information, lifecycle status, and aggregate counters.
    """
    id: int = Field(..., description="Database internal primary key")
    job_id: str = Field(..., description="Unique UUID identifier for the import job")
    filename: str = Field(..., description="Original name of the uploaded CSV file")
    file_size: int = Field(..., description="File size in bytes")
    status: JobStatus = Field(..., description="Current processing status (Pending, Processing, Completed, Failed)")
    total_records: int = Field(0, description="Total number of data rows detected in the CSV")
    valid_records: int = Field(0, description="Count of successfully validated records")
    invalid_records: int = Field(0, description="Count of records that failed validation checks")
    duplicate_records: int = Field(0, description="Count of duplicate records identified")
    error_message: Optional[str] = Field(None, description="Detailed error message if the job failed")
    created_at: datetime = Field(..., description="Timestamp when the job was created")
    completed_at: Optional[datetime] = Field(None, description="Timestamp when processing finished")

    model_config = ConfigDict(from_attributes=True)


class ImportJobDetail(ImportJobSummary):
    """
    Detailed response schema for a single CSV import job.
    Provides complete metadata and metrics for the requested job.
    """
    pass


class ImportRecordResponse(BaseModel):
    """
    Response schema for an individual imported customer record.
    Includes original row values, validation result, and parsed failure reasons list.
    """
    id: int = Field(..., description="Database internal primary key")
    job_id: str = Field(..., description="Associated import job UUID")
    row_number: int = Field(..., description="1-indexed row number from the CSV file")
    name: Optional[str] = Field(None, description="Customer name as provided in the CSV")
    email: Optional[str] = Field(None, description="Customer email address as provided in the CSV")
    phone: Optional[str] = Field(None, description="Customer phone number as provided in the CSV")
    company: Optional[str] = Field(None, description="Customer company name as provided in the CSV")
    city: Optional[str] = Field(None, description="Customer city as provided in the CSV")
    is_valid: bool = Field(False, description="True if the record passed all validation checks")
    validation_reasons: Optional[List[str]] = Field(
        None,
        description="List of reasons explaining why this record is invalid (e.g. ['Invalid email', 'Missing company'])",
    )

    @field_validator("validation_reasons", mode="before")
    @classmethod
    def parse_validation_reasons(cls, value: Any) -> Optional[List[str]]:
        """
        Parses JSON string stored in the database into a clean Python list of strings.
        Handles nulls, empty strings, JSON arrays, and single text messages safely.
        """
        if value is None:
            return None
        if isinstance(value, list):
            return value
        if isinstance(value, str):
            clean_str = value.strip()
            if not clean_str:
                return None
            try:
                parsed = json.loads(clean_str)
                if isinstance(parsed, list):
                    return parsed
                return [str(parsed)]
            except (json.JSONDecodeError, TypeError):
                return [clean_str]
        return None

    model_config = ConfigDict(from_attributes=True)
