from typing import TYPE_CHECKING, Optional
from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.import_job import ImportJob


class ImportRecord(Base):
    """
    SQLAlchemy model representing an individual row imported from a CSV file.
    Retains the original raw CSV values, validation status, and JSON-encoded failure reasons.
    """
    __tablename__ = "import_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("import_jobs.job_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    row_number: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Original CSV cell values
    name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    company: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Row validation outcome
    is_valid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    validation_reasons: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Many-to-one relationship back to parent ImportJob
    job: Mapped["ImportJob"] = relationship("ImportJob", back_populates="records")

    def __repr__(self) -> str:
        return f"<ImportRecord(job_id='{self.job_id}', row={self.row_number}, is_valid={self.is_valid})>"
