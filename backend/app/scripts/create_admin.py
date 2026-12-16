"""Create an administrator account.

Usage:
    python -m app.scripts.create_admin \
        --email admin@resolveiq.com --password "change-me-now" --name "Admin User"
"""

import argparse
import sys

from sqlalchemy import select

from app.core.enums import Role
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.database.models import User


def main() -> int:
    parser = argparse.ArgumentParser(description="Create a ResolveIQ admin user")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--name", required=True)
    args = parser.parse_args()

    if len(args.password) < 8:
        print("Password must be at least 8 characters.", file=sys.stderr)
        return 1
    if len(args.password.encode("utf-8")) > 72:
        print("Password must be at most 72 bytes.", file=sys.stderr)
        return 1

    email = args.email.strip().lower()
    with SessionLocal() as db:
        existing = db.scalars(select(User).where(User.email == email)).first()
        if existing is not None:
            print(f"A user with email {email} already exists.", file=sys.stderr)
            return 1
        db.add(
            User(
                email=email,
                full_name=args.name.strip(),
                hashed_password=hash_password(args.password),
                role=Role.admin,
                is_active=True,
            )
        )
        db.commit()
    print(f"Admin user created: {email}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
