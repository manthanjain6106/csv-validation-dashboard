import uuid


def generate_job_id() -> str:
    """
    Generate a unique job identifier using standard UUID v4.
    Example: '7f6c2a2d-b530-4e4b-97c2-ecbb75d9e5b8'
    """
    return str(uuid.uuid4())
