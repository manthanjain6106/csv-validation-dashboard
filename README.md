# CSV Data Import & Validation Dashboard

> **Technical Assessment Submission for OnePrism LLP**

A full-stack web application for uploading, validating, and managing customer CSV records with background job execution, deterministic validation error reporting, search, filtering, server-side pagination, and clean CSV export.

---

## 🛠️ Tech Stack

### Frontend
- **Framework:** React 19 (`react` ^19.2.8)
- **Language:** TypeScript (`typescript` ~6.0.2)
- **Build Tool:** Vite (`vite` ^8.2.2)
- **Styling:** Tailwind CSS (`tailwindcss` ^3.4.19)
- **Icons:** Lucide React (`lucide-react` ^1.34.0)

### Backend
- **Framework:** FastAPI (`fastapi` >=0.110.0)
- **Language & Runtime:** Python 3.12+
- **ASGI Server:** Uvicorn (`uvicorn[standard]` >=0.28.0)
- **ORM:** SQLAlchemy 2.0+ (`sqlalchemy` >=2.0.28)
- **Database:** SQLite
- **Data Validation & Schemas:** Pydantic 2.0+ (`pydantic` >=2.6.4)
- **Background Processing:** FastAPI `BackgroundTasks`

---

## ✨ Features

- **CSV Drag-and-Drop Upload:** Seamless file dropzone with click-to-browse, file size display, and format validation.
- **Pre-Flight File Validation:** Immediate rejection of empty files, unsupported extensions, or missing required CSV headers before queueing.
- **Background CSV Processing:** Asynchronous file processing powered by `FastAPI BackgroundTasks` with isolated database sessions.
- **Import Job Lifecycle Tracking:** Real-time job status monitoring (`Pending` → `Processing` → `Completed` / `Failed`).
- **Comprehensive Row-Level Validation:** Evaluates missing names, malformed emails, invalid phone numbers, missing companies, and corrupt data.
- **Deterministic Reason Ordering:** Predictable, ordered list of validation error reasons per row.
- **In-File Duplicate Email Detection:** Case-insensitive duplicate detection scoped to the uploaded CSV (first occurrence retained as original).
- **Import History & Metrics:** Dashboard view listing past imports with aggregate counters (Total Records, Valid, Invalid, Duplicates).
- **Validation Result Explorer:** Interactive table displaying validated customer records, row numbers, and validation reason badges.
- **Search Across Fields:** Real-time search matching customer names, emails, phone numbers, companies, or cities.
- **Status Filtering:** Fast filtering by record validity status (`All`, `Valid`, `Invalid`).
- **Server-Side Pagination:** Efficient paginated record retrieval with pagination metadata delivered via HTTP response headers.
- **Clean CSV Export:** One-click download of all validated records from any completed job.
- **Robust UI States:** Polished loading spinners, empty states, error banners with retry buttons, and real-time backend health check indicator.
- **Responsive Interface:** Clean, modern layout styled with Tailwind CSS and accessible typography.

---

## 📁 Project Structure

```text
csv-validation-dashboard/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── downloads.py          # GET /api/imports/{job_id}/download endpoint
│   │   │   └── imports.py            # Upload, job listing, detail, and record querying endpoints
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── database.py           # Database engine & session re-exports
│   │   │   ├── import_job.py         # ImportJob ORM model & JobStatus enum
│   │   │   └── import_record.py      # ImportRecord ORM model with foreign key & cascade delete
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── import_schema.py      # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── csv_processor.py      # Background worker for parsing, validation, & persistence
│   │   │   └── validator.py          # Dedicated row-level validation engine
│   │   ├── utils/
│   │   │   ├── __init__.py
│   │   │   └── job_id.py             # UUID4 job identifier generator
│   │   ├── database.py               # SQLAlchemy engine, SessionLocal, and init_db
│   │   └── main.py                   # FastAPI app, lifespan setup, CORS, and health check
│   ├── tests/
│   │   ├── test_phase2.py            # Tests for database models, relationships, and retrieval
│   │   ├── test_phase3.py            # Tests for validation engine, CSV upload, background worker, & downloads
│   │   └── verify_phase4.py          # Phase 4 end-to-end API verification script
│   └── requirements.txt              # Backend Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── EmptyState.tsx        # Empty state component for tables and history
│   │   │   ├── ErrorState.tsx        # Error banner with retry trigger
│   │   │   ├── FileUploader.tsx      # Drag-and-drop CSV file uploader
│   │   │   ├── ImportHistory.tsx     # Historical import jobs table
│   │   │   ├── ImportSummaryCards.tsx # Summary metric cards (Total, Valid, Invalid, Duplicates)
│   │   │   ├── LoadingState.tsx      # Loading spinners and skeleton placeholders
│   │   │   ├── Pagination.tsx        # Server-side pagination controls & page size selector
│   │   │   ├── SearchFilter.tsx      # Search input and status filter buttons
│   │   │   ├── StatusBadge.tsx       # Status pill badges for jobs and records
│   │   │   └── ValidationTable.tsx   # Paginated records table with error badges
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx         # Main dashboard view (upload & import history)
│   │   │   └── ImportDetails.tsx     # Detailed job view with metrics, records, and export
│   │   ├── services/
│   │   │   └── api.ts                # API client with error handling & CSV download utility
│   │   ├── types/
│   │   │   └── index.ts              # TypeScript domain types and interfaces
│   │   ├── App.tsx                   # Top navigation, backend health monitor, routing, & layout
│   │   ├── index.css                 # Tailwind CSS directives & custom utility styles
│   │   └── main.tsx                  # React application entry point
│   ├── package.json                  # Frontend dependencies and scripts
│   ├── tailwind.config.js            # Tailwind CSS configuration
│   ├── postcss.config.js             # PostCSS plugins
│   ├── tsconfig.json                 # TypeScript compiler configuration
│   └── vite.config.ts                # Vite build and dev server configuration
├── sample-data/
│   ├── customers.csv                 # 20-row test dataset with intentional validation errors
│   └── customers_sample.csv          # 5-row sample dataset illustrating schema structure
├── .gitignore
└── README.md
```

---

## 📋 CSV Schema & Validation Rules

### Expected Columns
Uploaded CSV files must contain the following columns in the header row (matching is case-insensitive and trimmed of leading/trailing whitespace):

| Column | Required | Description |
| :--- | :---: | :--- |
| `name` | **Yes** | Full name of the customer (must not be empty or whitespace-only). |
| `email` | **Yes** | Valid customer email address. |
| `phone` | **Yes** | Valid customer telephone / mobile number. |
| `company` | **Yes** | Customer company / organization name (must not be empty or whitespace-only). |
| `city` | No | Customer city (captured and stored; optional for validity). |

### Validation Rules & Deterministic Reason Ordering
Each CSV row is evaluated against business rules in `validator.py`. If multiple rules fail on a single row, failure reasons are returned in this exact deterministic order:

1. **`Missing name`**: Triggered when the name field is empty or contains only whitespace.
2. **`Invalid email`**: Triggered when the email fails standard structure checks (`local-part@domain.tld`) or exceeds 254 characters. Rejects malformed values such as `john`, `john@`, and `@example.com`.
3. **`Duplicate email in file`**: Evaluated on normalized (trimmed, lowercase) emails. Flags subsequent occurrences of an email within the same uploaded file (the first occurrence is treated as original; subsequent occurrences are marked duplicate).
4. **`Invalid phone number`**: Accepts international and local phone numbers containing 7 to 15 digits with standard formatting characters (`+`, `-`, `.`, spaces, `()`). Rejects non-numeric strings (`abc`, `hello-phone`) and numbers with fewer than 7 digits (`123`).
5. **`Missing company`**: Triggered when the company field is empty or contains only whitespace.
6. **`Malformed or unexpected data`**: Triggered if field values contain null bytes (`\x00`) or parsing anomalies.

### Valid Record Criteria
A record is marked `is_valid: true` only if zero validation rules are triggered, with `validation_reasons: null`.

---

## 🔄 Job Lifecycle & Background Processing

```mermaid
stateDiagram-v2
    [*] --> Pending: POST /api/imports (HTTP 202)
    Pending --> Processing: Background worker starts
    Processing --> Completed: All rows parsed & saved
    Processing --> Failed: Unhandled exception / file read error
    Completed --> [*]
    Failed --> [*]
```

1. **Immediate Acceptance (`Pending`)**:
   `POST /api/imports` performs fast pre-flight validation (file format, non-empty content, required header verification, and non-empty data rows). It writes the file to temporary storage, creates an `ImportJob` record in SQLite with status `Pending`, dispatches the background task, and returns `HTTP 202 Accepted` immediately.
2. **Isolated Background Execution (`Processing`)**:
   The background worker (`process_csv_job`) executes via `FastAPI BackgroundTasks` with its own dedicated SQLAlchemy session (`SessionLocal()`), preventing request blocking or database connection contention.
3. **Summary Persistence & Cleanup (`Completed` / `Failed`)**:
   The worker updates row records, recalculates summary metrics (`total_records`, `valid_records`, `invalid_records`, `duplicate_records`), sets status to `Completed`, and deletes the temporary disk file in a `finally` block. If an unhandled exception occurs, the transaction is rolled back, the job status is set to `Failed`, and the error message is recorded.

---

## 🧠 Technical Decisions

### Why SQLite?
SQLite provides a zero-configuration, reliable relational database that is perfectly suited for local evaluation, automated testing, and time-boxed assessments without requiring external database server dependencies.

### Why FastAPI BackgroundTasks?
`FastAPI BackgroundTasks` provides lightweight, in-process asynchronous task execution without the overhead and complexity of external message brokers (such as Redis or RabbitMQ) and worker pools (such as Celery), satisfying the assessment requirements cleanly.

### Why a Dedicated `validator.py`?
Isolating row-validation logic into a standalone service ensures business rules remain decoupled from HTTP request handling and database persistence. This makes the validation engine straightforward to unit test and maintain.

### Why a Dedicated `csv_processor.py`?
Separating CSV stream parsing, database transactions, job status updates, and temporary file cleanup into a dedicated module ensures clean separation of concerns and avoids cluttering API route handlers.

### Why In-File Duplicate Detection?
Duplicate email detection is scoped to the current uploaded file to identify duplicate rows within a specific batch. This avoids blocking valid historical re-imports or multi-batch workflows while accurately flagging internal dataset duplicates.

### Why Temporary Disk Files?
Streaming the uploaded file to temporary OS storage allows the background worker to process files safely after the HTTP response has returned, without holding entire file payloads in memory. Temporary files are guaranteed to be cleaned up in a `finally` block.

---

## 🌐 API Endpoints

| Method | Endpoint | Status | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | `200` | Service health status check (`{"status": "ok"}`). |
| `POST` | `/api/imports` | `202` | Upload CSV file, validate headers, create job, and queue background validation. |
| `GET` | `/api/imports` | `200` | List all historical and current import jobs ordered by `created_at` descending. |
| `GET` | `/api/imports/{job_id}` | `200` / `404` | Get single import job metadata and aggregate summary metrics. |
| `GET` | `/api/imports/{job_id}/records` | `200` / `404` | Get paginated raw records with validation error reasons, search, and status filters. |
| `GET` | `/api/imports/{job_id}/download` | `200` / `400` / `404` | Download valid records from a completed import as a clean CSV file. |

### Records Endpoint Query Parameters
`GET /api/imports/{job_id}/records` supports the following query parameters:
- `page` *(integer, default: 1)*: Page number (1-indexed).
- `limit` *(integer, default: 50, max: 500)*: Records per page.
- `search` *(string, optional)*: Filter by customer `name`, `email`, `phone`, `company`, or `city`.
- `status` *(string, optional)*: Filter by record status (`all`, `valid`, `invalid`).

### Pagination Headers
The records endpoint delivers pagination metadata via standard HTTP response headers:
- `X-Total-Count`: Total number of matching records.
- `X-Page`: Current page number.
- `X-Limit`: Page size limit.
- `X-Total-Pages`: Total number of available pages.

---

## 📖 API Documentation

Interactive API documentation is available at `/docs` when the FastAPI server is running:
- **Swagger UI:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

---

## 🚀 Local Setup & Installation

### Prerequisites
- Python 3.12+
- Node.js 18+ and npm

### 1. Backend Setup (FastAPI)

```bash
# Navigate to the backend directory
cd backend

# Create and activate a Python virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1    # Windows PowerShell (or source venv/bin/activate on macOS/Linux)

# Install dependencies
pip install -r requirements.txt

# Start the development server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend server will start at `http://127.0.0.1:8000`.

### 2. Frontend Setup (React + Vite)

```bash
# In a new terminal, navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

The frontend application will be accessible at `http://localhost:5173`.

---

## 🧪 Testing

### Automated Backend Tests
The repository includes 24 automated unit and integration tests covering database models, UUID generation, cascading deletion, health check, job listings, detail retrieval, pagination, validation engine rules (email, phone, name, company, duplicates, deterministic ordering), CSV uploads, lifecycle transitions, download exports, and error handling.

To run the automated test suite:

```bash
cd backend
.\venv\Scripts\python.exe -m unittest discover tests
```

*Result:* `Ran 24 tests ... OK`

### Frontend Production Build Verification
To verify TypeScript compilation and frontend production bundling:

```bash
cd frontend
npm run build
```

*Result:* Builds cleanly with 0 errors and 0 warnings.

### Manual Verification Scenarios
The following functional test scenarios have been verified:
1. **Valid CSV Import:** Uploading valid data completes and displays correct summary counts.
2. **Missing Required Columns:** Uploading CSVs missing mandatory columns (e.g. `company`) returns HTTP 400 with descriptive error details.
3. **Empty CSV Upload:** 0-byte files or headers-only files are rejected with HTTP 400.
4. **Multiple Validation Errors:** Single rows with multiple flaws (e.g. missing name + bad email + bad phone) return reasons in deterministic order.
5. **Duplicate Email Detection:** In-file duplicates are correctly flagged on subsequent rows.
6. **Invalid Phone Formats:** Short numbers (`123`) and non-numeric strings (`abc`) are flagged as invalid.
7. **Missing Company & Name:** Empty or whitespace-only values trigger validation errors.
8. **Search & Filter:** Searching by name/email/company and filtering by `Valid`/`Invalid` updates records and pagination in real time.
9. **Server-Side Pagination:** Navigating pages updates rows according to `X-Total-Count` and `X-Total-Pages`.
10. **Clean CSV Download:** Exporting valid records produces a valid CSV file containing only passing rows with standard headers.

---

## 📊 Sample Data

The `sample-data/` directory contains sample datasets for testing:
- **`sample-data/customers.csv`**: A 20-row dataset featuring realistic customer records and intentional validation test cases (missing names, malformed emails, in-file duplicates, short/invalid phone numbers, and missing companies).
- **`sample-data/customers_sample.csv`**: A 5-row clean dataset demonstrating the expected schema format.

---

## 📌 Assumptions

1. **Phone Validation Heuristic:** Phone numbers must contain between 7 and 15 digits and use standard phone formatting symbols (`+`, `-`, `()`, `.`, spaces), allowing international and local formats while rejecting arbitrary text or excessively short numbers.
2. **In-File Duplicate Scope:** Duplicate email detection is scoped to each individual uploaded file (the first occurrence is treated as original; subsequent occurrences are marked duplicate) and is case-insensitive.
3. **Optional City Field:** The `city` column is captured and stored, but empty values do not cause validation failure.
4. **Temporary File Lifecycle:** Uploaded CSVs are stored in system temporary storage during background processing and deleted immediately upon completion or failure.
5. **SQLite Persistence:** SQLite is used for persistent local storage, satisfying all single-instance assessment requirements without external service dependencies.

---

## ⚠️ Known Limitations

- **In-Process Background Tasks:** `FastAPI BackgroundTasks` operates within the application server process. In high-concurrency production deployments with multiple server nodes, this would be upgraded to a distributed task queue (such as Celery with Redis or RabbitMQ).
- **Database Concurrency:** SQLite is well-suited for local execution and single-instance workloads, but production deployments with heavy concurrent write traffic would transition to PostgreSQL.
- **Job Progress Granularity:** Processing status is tracked via discrete lifecycle states (`Pending`, `Processing`, `Completed`, `Failed`) rather than row-by-row streaming percentage.
- **Duplicate Detection Scope:** Duplicate detection is scoped per uploaded CSV batch rather than enforcing global uniqueness across all historical imports.

---

## 🚢 Deployment Note

Deployment was not included as it was an optional assessment enhancement; the project is optimized for local setup, development, and testing.
