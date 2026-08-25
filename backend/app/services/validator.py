import re
from typing import Any, Dict, List, Optional, Set, Tuple

# Standard email regex: local-part@domain.tld
EMAIL_REGEX = re.compile(
    r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
)

# Phone regex: optional leading +, followed by digits, spaces, hyphens, periods, or parentheses.
# Must contain between 7 and 15 digits overall.
PHONE_CHARS_REGEX = re.compile(r"^\+?[0-9\s\-\.\(\)]{7,25}$")


def is_valid_email(email: Optional[str]) -> bool:
    """
    Validates email format using standard, understandable pattern.
    Rejects malformed addresses such as 'john', 'john@', '@example.com'.
    """
    if not email:
        return False
    clean_email = email.strip()
    if len(clean_email) > 254:
        return False
    return bool(EMAIL_REGEX.match(clean_email))


def is_valid_phone(phone: Optional[str]) -> bool:
    """
    Validates phone number format.
    Accepts international and local formats containing 7-15 digits and standard formatting symbols (+, -, ., space, ()).
    Rejects non-numeric strings ('abc', 'hello-phone') and excessively short numbers ('123').
    """
    if not phone:
        return False
    clean_phone = phone.strip()
    if not PHONE_CHARS_REGEX.match(clean_phone):
        return False
    # Extract only digit characters to verify legitimate phone digit length
    digits = [c for c in clean_phone if c.isdigit()]
    return 7 <= len(digits) <= 15


def validate_row(
    row: Dict[str, Any],
    seen_emails_in_file: Set[str],
) -> Tuple[bool, Optional[List[str]], bool]:
    """
    Validates a single CSV data row against business rules.
    Maintains deterministic validation reason ordering:
      1. Missing name
      2. Invalid email
      3. Duplicate email in file
      4. Invalid phone number
      5. Missing company
      6. Malformed or unexpected data

    Args:
        row: Dictionary of cell values (keys normalized to lowercase strings).
        seen_emails_in_file: Set of lowercase normalized emails already encountered in this CSV.

    Returns:
        Tuple of:
          - is_valid (bool): True if no validation errors.
          - validation_reasons (Optional[List[str]]): List of error messages or None if valid.
          - is_duplicate (bool): True if this row was flagged as a duplicate email.
    """
    reasons: List[str] = []
    is_duplicate = False

    name = str(row.get("name") or "").strip()
    email = str(row.get("email") or "").strip()
    phone = str(row.get("phone") or "").strip()
    company = str(row.get("company") or "").strip()

    # Rule 1: Missing name
    if not name:
        reasons.append("Missing name")

    # Rule 2: Invalid email
    if not email or not is_valid_email(email):
        reasons.append("Invalid email")
    else:
        # Rule 3: Duplicate email in file (only evaluated if email itself is valid/non-empty)
        normalized_email = email.lower()
        if normalized_email in seen_emails_in_file:
            reasons.append("Duplicate email in file")
            is_duplicate = True

    # Rule 4: Invalid phone number
    if not phone or not is_valid_phone(phone):
        reasons.append("Invalid phone number")

    # Rule 5: Missing company
    if not company:
        reasons.append("Missing company")

    # Rule 6: Malformed or unexpected data (e.g. check for null bytes or excessive field length)
    for k, v in row.items():
        if isinstance(v, str) and "\x00" in v:
            reasons.append("Malformed or unexpected data")
            break

    is_valid = len(reasons) == 0
    return is_valid, (reasons if reasons else None), is_duplicate
