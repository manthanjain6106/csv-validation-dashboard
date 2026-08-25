import json
import unittest
import uuid
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models.import_job import ImportJob, JobStatus
from app.models.import_record import ImportRecord
from app.utils.job_id import generate_job_id


class TestPhase2Backend(unittest.TestCase):
    """
    Test suite for Phase 2: Database models, relationships, and API endpoints.
    """

    @classmethod
    def setUpClass(cls):
        # Use an in-memory SQLite database with StaticPool to share connection across threads in TestClient
        cls.test_engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=cls.test_engine
        )

    def setUp(self):
        # Create all tables fresh for each test
        Base.metadata.create_all(bind=self.test_engine)
        self.db = self.TestingSessionLocal()

        def override_get_db():
            db = self.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(bind=self.test_engine)
        app.dependency_overrides.clear()

    def test_job_id_generator(self):
        """Test UUID generation format and uniqueness."""
        id1 = generate_job_id()
        id2 = generate_job_id()
        self.assertIsInstance(id1, str)
        self.assertNotEqual(id1, id2)
        # Validate that generated string is a valid UUID
        parsed_uuid = uuid.UUID(id1)
        self.assertEqual(str(parsed_uuid), id1)

    def test_database_models_and_relationship(self):
        """Test creating ImportJob with child ImportRecords and cascading deletion."""
        job_id = generate_job_id()
        job = ImportJob(
            job_id=job_id,
            filename="customers_sample.csv",
            file_size=1024,
            status=JobStatus.COMPLETED.value,
            total_records=2,
            valid_records=1,
            invalid_records=1,
            duplicate_records=0,
        )
        self.db.add(job)
        self.db.commit()

        record1 = ImportRecord(
            job_id=job_id,
            row_number=1,
            name="Alice Smith",
            email="alice@example.com",
            phone="+1-555-0101",
            company="Acme Corp",
            city="New York",
            is_valid=True,
            validation_reasons=None,
        )
        record2 = ImportRecord(
            job_id=job_id,
            row_number=2,
            name="Bob Jones",
            email="invalid-email",
            phone="123",
            company="",
            city="Chicago",
            is_valid=False,
            validation_reasons=json.dumps(["Invalid email format", "Missing company name"]),
        )
        self.db.add_all([record1, record2])
        self.db.commit()

        # Query job and verify relationships
        queried_job = self.db.query(ImportJob).filter_by(job_id=job_id).first()
        self.assertIsNotNone(queried_job)
        self.assertEqual(len(queried_job.records), 2)
        self.assertEqual(queried_job.records[0].name, "Alice Smith")
        self.assertEqual(queried_job.records[1].name, "Bob Jones")

        # Test cascading deletion
        self.db.delete(queried_job)
        self.db.commit()
        records_after_delete = self.db.query(ImportRecord).filter_by(job_id=job_id).all()
        self.assertEqual(len(records_after_delete), 0)

    def test_health_check_endpoint(self):
        """Test GET /api/health."""
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_get_imports_empty(self):
        """Test GET /api/imports returns empty list [] when database is empty."""
        response = self.client.get("/api/imports")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_get_imports_with_data(self):
        """Test GET /api/imports returns list of import jobs."""
        job_id = generate_job_id()
        job = ImportJob(
            job_id=job_id,
            filename="data.csv",
            file_size=2048,
            status=JobStatus.PROCESSING.value,
            total_records=50,
            valid_records=30,
            invalid_records=20,
            duplicate_records=0,
        )
        self.db.add(job)
        self.db.commit()

        response = self.client.get("/api/imports")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["job_id"], job_id)
        self.assertEqual(data[0]["filename"], "data.csv")
        self.assertEqual(data[0]["status"], "Processing")
        self.assertEqual(data[0]["total_records"], 50)

    def test_get_import_by_id_success_and_not_found(self):
        """Test GET /api/imports/{job_id} for existing and non-existent IDs."""
        # 1. Non-existent ID returns 404
        response_404 = self.client.get("/api/imports/non-existent-uuid")
        self.assertEqual(response_404.status_code, 404)
        self.assertIn("not found", response_404.json()["detail"].lower())

        # 2. Existing ID returns full job details
        job_id = generate_job_id()
        job = ImportJob(
            job_id=job_id,
            filename="test_upload.csv",
            file_size=512,
            status=JobStatus.COMPLETED.value,
            total_records=10,
            valid_records=8,
            invalid_records=2,
            duplicate_records=1,
        )
        self.db.add(job)
        self.db.commit()

        response_200 = self.client.get(f"/api/imports/{job_id}")
        self.assertEqual(response_200.status_code, 200)
        data = response_200.json()
        self.assertEqual(data["job_id"], job_id)
        self.assertEqual(data["filename"], "test_upload.csv")
        self.assertEqual(data["status"], "Completed")
        self.assertEqual(data["valid_records"], 8)
        self.assertEqual(data["invalid_records"], 2)

    def test_get_import_records_pagination_and_validation_parsing(self):
        """Test GET /api/imports/{job_id}/records pagination and validation reason deserialization."""
        # 1. 404 for unknown job
        res_404 = self.client.get("/api/imports/unknown-id/records")
        self.assertEqual(res_404.status_code, 404)

        # 2. Create job with 5 records
        job_id = generate_job_id()
        job = ImportJob(
            job_id=job_id,
            filename="test_pagination.csv",
            file_size=1000,
            status=JobStatus.COMPLETED.value,
            total_records=5,
            valid_records=4,
            invalid_records=1,
        )
        self.db.add(job)
        self.db.commit()

        records = [
            ImportRecord(
                job_id=job_id,
                row_number=i,
                name=f"User {i}",
                email=f"user{i}@example.com",
                phone="555-0100",
                company="Company",
                city="City",
                is_valid=(i != 3),
                validation_reasons=json.dumps(["Invalid phone format"]) if i == 3 else None,
            )
            for i in range(1, 6)
        ]
        self.db.add_all(records)
        self.db.commit()

        # Page 1, limit 2
        res_p1 = self.client.get(f"/api/imports/{job_id}/records?page=1&limit=2")
        self.assertEqual(res_p1.status_code, 200)
        data_p1 = res_p1.json()
        self.assertEqual(len(data_p1), 2)
        self.assertEqual(data_p1[0]["row_number"], 1)
        self.assertEqual(data_p1[1]["row_number"], 2)

        # Page 2, limit 2 (contains invalid row 3)
        res_p2 = self.client.get(f"/api/imports/{job_id}/records?page=2&limit=2")
        self.assertEqual(res_p2.status_code, 200)
        data_p2 = res_p2.json()
        self.assertEqual(len(data_p2), 2)
        self.assertEqual(data_p2[0]["row_number"], 3)
        self.assertFalse(data_p2[0]["is_valid"])
        self.assertEqual(data_p2[0]["validation_reasons"], ["Invalid phone format"])

        # Page 3, limit 2 (last record)
        res_p3 = self.client.get(f"/api/imports/{job_id}/records?page=3&limit=2")
        self.assertEqual(res_p3.status_code, 200)
        data_p3 = res_p3.json()
        self.assertEqual(len(data_p3), 1)
        self.assertEqual(data_p3[0]["row_number"], 5)


if __name__ == "__main__":
    unittest.main()
