import urllib.request
import json

def main():
    # 1. Fetch imports
    with urllib.request.urlopen("http://127.0.0.1:8000/api/imports") as r:
        imports = json.loads(r.read().decode())
        print(f"Total import jobs in DB: {len(imports)}")
        if not imports:
            print("No jobs found.")
            return
        job = imports[0]
        job_id = job["job_id"]
        print(f"Job: {job['filename']} | Status: {job['status']} | Total: {job['total_records']} | Valid: {job['valid_records']} | Invalid: {job['invalid_records']} | Duplicates: {job['duplicate_records']}")

    # 2. Search test
    with urllib.request.urlopen(f"http://127.0.0.1:8000/api/imports/{job_id}/records?search=Sophia") as r:
        records = json.loads(r.read().decode())
        total_header = r.headers.get("X-Total-Count")
        print(f"Search 'Sophia' count: {len(records)} | X-Total-Count: {total_header}")
        for rec in records:
            print(f"  - Row {rec['row_number']}: {rec['name']} | Valid: {rec['is_valid']} | Reasons: {rec['validation_reasons']}")

    # 3. Status filter valid
    with urllib.request.urlopen(f"http://127.0.0.1:8000/api/imports/{job_id}/records?status=valid") as r:
        records = json.loads(r.read().decode())
        print(f"Status 'valid' count: {len(records)} | X-Total-Count: {r.headers.get('X-Total-Count')}")

    # 4. Status filter invalid
    with urllib.request.urlopen(f"http://127.0.0.1:8000/api/imports/{job_id}/records?status=invalid") as r:
        records = json.loads(r.read().decode())
        print(f"Status 'invalid' count: {len(records)} | X-Total-Count: {r.headers.get('X-Total-Count')}")

    # 5. Download test
    with urllib.request.urlopen(f"http://127.0.0.1:8000/api/imports/{job_id}/download") as r:
        content = r.read().decode()
        disposition = r.headers.get("Content-Disposition")
        lines = content.strip().split("\n")
        print(f"Download: Status 200 OK | Disposition: {disposition} | Lines: {len(lines)} (Header + {len(lines) - 1} valid rows)")

if __name__ == "__main__":
    main()
