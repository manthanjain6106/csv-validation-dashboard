import io
import json
import tempfile
import unittest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, SessionLocal as DefaultSessionLocal, get_db
from app.main import app
from app.models.import_job import ImportJob, JobStatus
from app.models.import_record import ImportRecord
import app.services.csv_processor as csv_processor_module
from app.services.csv_processor import process_csv_job
from app.services.validator import is_valid_email, is_valid_phone, validate_row
from app.utils.job_id import generate_job_id


class TestPhase3ValidationAndImport(unittest.TestCase):
    """
    Automated test suite for Phase 3:
    CSV Upload, Validation Engine, Background Processing, Record Storage, and Download.
    """

    @classmethod
    def setUpClass(cls):
        cls.test_engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=cls.test_engine
        )

    def setUp(self):
        Base.metadata.create_all(bind=self.test_engine)
        self.db = self.TestingSessionLocal()

        def override_get_db():
            db = self.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        csv_processor_module.SessionLocal = self.TestingSessionLocal
        self.client = TestClient(app)

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(bind=self.test_engine)
        app.dependency_overrides.clear()
        csv_processor_module.SessionLocal = DefaultSessionLocal

    # ----------------------------------------------------------------------
    # 1. Validation Engine Unit Tests
    # ----------------------------------------------------------------------

    def test_email_validation(self):
        """Test valid and invalid email addresses."""
        valid_emails = [
            "john@example.com",
            "john.doe@company.co",
            "user+tag@domain.org",
            "first_last@sub.domain.com",
        ]
        for email in valid_emails:
            self.assertTrue(is_valid_email(email), f"Expected '{email}' to be valid")

        invalid_emails = [
            "john",
            "john@",
            "@example.com",
            "john@example",
            "plainaddress",
            "",
            None,
        ]
        for email in invalid_emails:
            self.assertFalse(is_valid_email(email), f"Expected '{email}' to be invalid")

    def test_phone_validation(self):
        """Test valid and invalid phone numbers."""
        valid_phones = [
            "+1-555-0101",
            "+91 9876543210",
            "+919876543210",
            "9876543210",
            "+1 (555) 010-5555",
            "555-0199",
            "+44 20 7946 0912",
        ]
        for phone in valid_phones:
            self.assertTrue(is_valid_phone(phone), f"Expected '{phone}' to be valid")

        invalid_phones = [
            "abc",
            "123",
            "hello-phone",
            "12345",
            "",
            None,
        ]
        for phone in invalid_phones:
            self.assertFalse(is_valid_phone(phone), f"Expected '{phone}' to be invalid")

    def test_validate_row_missing_name(self):
        """Test rule 1: Missing name."""
        row = {"name": "", "email": "a@b.com", "phone": "+1-555-0100", "company": "Acme", "city": "NY"}
        is_valid, reasons, is_dup = validate_row(row, set())
        self.assertFalse(is_valid)
        self.assertEqual(reasons, ["Missing name"])
        self.assertFalse(is_dup)

    def test_validate_row_invalid_email(self):
        """Test rule 2: Invalid email."""
        row = {"name": "Alice", "email": "invalid@", "phone": "+1-555-0100", "company": "Acme", "city": "NY"}
        is_valid, reasons, is_dup = validate_row(row, set())
        self.assertFalse(is_valid)
        self.assertEqual(reasons, ["Invalid email"])
        self.assertFalse(is_dup)

    def test_validate_row_duplicate_email(self):
        """Test rule 3: Duplicate email in file (case-insensitive)."""
        seen = {"alice@example.com"}
        row = {"name": "Alice 2", "email": "ALICE@EXAMPLE.COM", "phone": "+1-555-0100", "company": "Acme", "city": "NY"}
        is_valid, reasons, is_dup = validate_row(row, seen)
        self.assertFalse(is_valid)
        self.assertEqual(reasons, ["Duplicate email in file"])
        self.assertTrue(is_dup)

    def test_validate_row_invalid_phone(self):
        """Test rule 4: Invalid phone number."""
        row = {"name": "Alice", "email": "a@b.com", "phone": "123", "company": "Acme", "city": "NY"}
        is_valid, reasons, is_dup = validate_row(row, set())
        self.assertFalse(is_valid)
        self.assertEqual(reasons, ["Invalid phone number"])

    def test_validate_row_missing_company(self):
        """Test rule 5: Missing company."""
        row = {"name": "Alice", "email": "a@b.com", "phone": "+1-555-0100", "company": "   ", "city": "NY"}
        is_valid, reasons, is_dup = validate_row(row, set())
        self.assertFalse(is_valid)
        self.assertEqual(reasons, ["Missing company"])

    def test_validate_row_multiple_errors_deterministic_order(self):
        """Test multiple validation errors in deterministic order."""
        row = {"name": "", "email": "bad-email", "phone": "abc", "company": "", "city": "NY"}
        is_valid, reasons, _ = validate_row(row, set())
        self.assertFalse(is_valid)
        expected_order = [
            "Missing name",
            "Invalid email",
            "Invalid phone number",
            "Missing company",
        ]
        self.assertEqual(reasons, expected_order)

    # ----------------------------------------------------------------------
    # 2. Upload API Endpoint & Background Processing Tests
    # ----------------------------------------------------------------------

    def test_upload_successful_and_completed_lifecycle(self):
        """Test uploading a valid CSV file, immediate 202 response, and background processing completion."""
        csv_content = (
            "name,email,phone,company,city\n"
            "Alice Smith,alice@example.com,+1-555-0101,Acme Corp,New York\n"
            "Bob Jones,bob@example.com,+1-555-0102,Beta LLC,Chicago\n"
            ",charlie@example.com,+1-555-0103,Gamma Inc,Austin\n"  # Missing name
            "Duplicate Alice,ALICE@EXAMPLE.COM,+1-555-0104,Acme Corp,New York\n"  # Duplicate email
        )
        file_bytes = csv_content.encode("utf-8")
        files = {"file": ("test_customers.csv", io.BytesIO(file_bytes), "text/csv")}

        # 1. POST upload
        response = self.client.post("/api/imports", files=files)
        self.assertEqual(response.status_code, 202)
        data = response.json()
        self.assertIn("job_id", data)
        self.assertEqual(data["filename"], "test_customers.csv")
        job_id = data["job_id"]

        # 2. Query job details (TestClient executes BackgroundTasks before returning)
        job_resp = self.client.get(f"/api/imports/{job_id}")
        self.assertEqual(job_resp.status_code, 200)
        job_data = job_resp.json()
        self.assertEqual(job_data["status"], "Completed")
        self.assertEqual(job_data["total_records"], 4)
        self.assertEqual(job_data["valid_records"], 2)
        self.assertEqual(job_data["invalid_records"], 2)
        self.assertEqual(job_data["duplicate_records"], 1)
        self.assertEqual(job_data["valid_records"] + job_data["invalid_records"], job_data["total_records"])

        # 3. Query records
        records_resp = self.client.get(f"/api/imports/{job_id}/records")
        self.assertEqual(records_resp.status_code, 200)
        records = records_resp.json()
        self.assertEqual(len(records), 4)

        # Verify Record 1 (Valid)
        self.assertEqual(records[0]["name"], "Alice Smith")
        self.assertTrue(records[0]["is_valid"])
        self.assertIsNone(records[0]["validation_reasons"])

        # Verify Record 3 (Missing name)
        self.assertEqual(records[2]["email"], "charlie@example.com")
        self.assertFalse(records[2]["is_valid"])
        self.assertEqual(records[2]["validation_reasons"], ["Missing name"])

        # Verify Record 4 (Duplicate email)
        self.assertEqual(records[3]["name"], "Duplicate Alice")
        self.assertFalse(records[3]["is_valid"])
        self.assertEqual(records[3]["validation_reasons"], ["Duplicate email in file"])

    def test_upload_missing_required_columns(self):
        """Test upload rejection when required columns are missing."""
        invalid_csv = "name,email,city\nJohn,john@example.com,NY\n"
        files = {"file": ("missing_cols.csv", io.BytesIO(invalid_csv.encode("utf-8")), "text/csv")}
        response = self.client.post("/api/imports", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("Missing required columns", response.json()["detail"])
        # Ensure no ImportJob was created
        self.assertEqual(self.db.query(ImportJob).count(), 0)

    def test_upload_empty_csv(self):
        """Test upload rejection when CSV is truly empty (0 bytes)."""
        files = {"file": ("empty.csv", io.BytesIO(b""), "text/csv")}
        response = self.client.post("/api/imports", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("empty", response.json()["detail"].lower())
        # Ensure no ImportJob was created
        self.assertEqual(self.db.query(ImportJob).count(), 0)

    def test_upload_headers_only_csv(self):
        """Test upload rejection when CSV contains valid headers but zero data rows."""
        headers_only_csv = "name,email,phone,company,city\n"
        files = {"file": ("headers_only.csv", io.BytesIO(headers_only_csv.encode("utf-8")), "text/csv")}
        response = self.client.post("/api/imports", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("contains no data rows", response.json()["detail"])
        # Ensure no ImportJob was created in the database
        self.assertEqual(self.db.query(ImportJob).count(), 0)

    def test_upload_non_csv_file(self):
        """Test upload rejection for non-csv file extension."""
        files = {"file": ("data.pdf", io.BytesIO(b"%PDF-1.4..."), "application/pdf")}
        response = self.client.post("/api/imports", files=files)
        self.assertEqual(response.status_code, 400)
        self.assertIn("Only .csv files are supported", response.json()["detail"])
        self.assertEqual(self.db.query(ImportJob).count(), 0)

    # ----------------------------------------------------------------------
    # 3. Download Valid Records Tests
    # ----------------------------------------------------------------------

    def test_download_valid_records_success(self):
        """Test downloading CSV containing only valid records."""
        csv_content = (
            "name,email,phone,company,city\n"
            "Valid User,valid@example.com,+1-555-0101,Good Co,Boston\n"
            ",invalid@example.com,+1-555-0102,Bad Co,Austin\n"  # invalid
        )
        files = {"file": ("dataset.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
        res_upload = self.client.post("/api/imports", files=files)
        job_id = res_upload.json()["job_id"]

        download_res = self.client.get(f"/api/imports/{job_id}/download")
        self.assertEqual(download_res.status_code, 200)
        self.assertEqual(download_res.headers["content-type"], "text/csv; charset=utf-8")
        self.assertIn("attachment; filename=", download_res.headers["content-disposition"])

        csv_text = download_res.text
        lines = csv_text.strip().split("\n")
        self.assertEqual(len(lines), 2)  # Header + 1 valid row
        self.assertEqual(lines[0], "name,email,phone,company,city")
        self.assertEqual(lines[1], "Valid User,valid@example.com,+1-555-0101,Good Co,Boston")

    def test_download_no_valid_records(self):
        """Test download returns 400 when there are no valid records in the import."""
        csv_content = (
            "name,email,phone,company,city\n"
            ",invalid_email,123,,Austin\n"
        )
        files = {"file": ("all_invalid.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
        res_upload = self.client.post("/api/imports", files=files)
        job_id = res_upload.json()["job_id"]

        download_res = self.client.get(f"/api/imports/{job_id}/download")
        self.assertEqual(download_res.status_code, 400)
        self.assertIn("No valid records available", download_res.json()["detail"])

    def test_download_non_existent_job(self):
        """Test download returns 404 for unknown job_id."""
        response = self.client.get("/api/imports/non-existent-uuid/download")
        self.assertEqual(response.status_code, 404)

    # ----------------------------------------------------------------------
    # 4. Background Processor Failure & Error Handling
    # ----------------------------------------------------------------------

    def test_process_csv_job_failure_handling(self):
        """Test that unhandled errors in background processing set job status to Failed."""
        # Create job in database
        job_id = generate_job_id()
        job = ImportJob(
            job_id=job_id,
            filename="bad_file.csv",
            file_size=100,
            status=JobStatus.PENDING.value,
        )
        self.db.add(job)
        self.db.commit()

        # Create a temporary corrupt file that causes an open/read failure or invalid path
        temp_corrupt = tempfile.NamedTemporaryFile(delete=False, suffix=".csv", mode="wb")
        temp_corrupt.write(b"\x00\x01\x02")
        temp_corrupt.close()

        # Execute processor with non-existent path to trigger exception
        process_csv_job(
            job_id=job_id,
            temp_file_path="/invalid/non_existent_path.csv",
            session_factory=self.TestingSessionLocal,
        )

        # Verify job is marked as Failed with an error message
        db_job = self.db.query(ImportJob).filter_by(job_id=job_id).first()
        self.assertIsNotNone(db_job)
        self.assertEqual(db_job.status, JobStatus.FAILED.value)
        self.assertIsNotNone(db_job.error_message)


if __name__ == "__main__":
    unittest.main()
