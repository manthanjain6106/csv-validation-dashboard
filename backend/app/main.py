from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.downloads import router as downloads_router
from app.api.imports import router as imports_router
from app.database import init_db
import app.models  # Ensures all model tables are registered in Base metadata


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan context manager.
    Initializes database tables upon application startup.
    """
    init_db()
    yield


app = FastAPI(
    title="CSV Data Import & Validation Dashboard API",
    description="Backend API for CSV import jobs, customer record persistence, background validation engine, and data export.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS for local frontend development (Vite defaults to port 5173)
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count", "X-Page", "X-Limit", "X-Total-Pages", "Content-Disposition"],
)

# Register API feature routers
app.include_router(imports_router)
app.include_router(downloads_router)


@app.get("/api/health", tags=["Health"], summary="Check backend service health")
def health_check():
    """Health check endpoint to verify backend service status."""
    return {"status": "ok"}
