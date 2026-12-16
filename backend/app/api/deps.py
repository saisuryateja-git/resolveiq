import uuid
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.enums import Role
from app.core.errors import AppError, forbidden
from app.core.security import decode_access_token
from app.database.connection import get_db
from app.database.models import User

bearer_scheme = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(401, "NOT_AUTHENTICATED", "Authentication is required.")
    payload = decode_access_token(credentials.credentials)
    try:
        user_id = uuid.UUID(str(payload.get("sub")))
    except (ValueError, TypeError):
        raise AppError(401, "NOT_AUTHENTICATED", "The access token is invalid.")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppError(401, "NOT_AUTHENTICATED", "The account is not active.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != Role.admin:
        raise forbidden("Administrator access is required.")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
