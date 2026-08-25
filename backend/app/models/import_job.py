from datetime import datetime, timezone
import enum
from typing import TYPE_CHECKING, List, Optional
from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.import_record import ImportRecord


class JobStatus(str, enum.Enum):
    """
    Conceptual lifecycle states for CSV import jobs.
    Using string enumeration for database readability and clean API serialization.
    """
    PENDING = "Pending"
    PROCESSING = "Processing"
    COMPLETED = "Completed"
    FAILED = "Failed"


def utc_now() -> datetime:
    """Helper to generate timezone-aware UTC timestamps."""
    return datetime.now(timezone.utc)


class ImportJob(Base):
    """
    SQLAlchemy model representing a CSV import batch job.
    Tracks file metadata, execution lifecycle status, and aggregate row counters.
    """
    __tablename__ = "import_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[str] = mapped_column(String(36), unique=True, index=True, nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default=JobStatus.PENDING.value)
    
    total_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    valid_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    invalid_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duplicate_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # One-to-many relationship: One ImportJob contains many ImportRecord rows
    records: Mapped[List["ImportRecord"]] = relationship(
        "ImportRecord",
        back_populates="job",
        cascade="all, delete-orphan",
        order_by="ImportRecord.row_number",
    )

    def __repr__(self) -> str:
        return f"<ImportJob(job_id='{self.job_id}', status='{self.status}', filename='{self.filename}')>"
