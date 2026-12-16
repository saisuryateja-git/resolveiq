from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.enums import Role
from app.core.errors import AppError, conflict
from app.core.security import create_access_token, hash_password, verify_password
from app.database.models import User
from app.schemas.user import LoginRequest, RegisterRequest, TokenResponse, UserPublic

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenResponse:
    token, expires_in = create_access_token(str(user.id), user.role.value)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=expires_in,
        user=UserPublic.model_validate(user),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: DbSession) -> TokenResponse:
    email = str(payload.email).lower()
    existing = db.scalars(select(User).where(User.email == email)).first()
    if existing is not None:
        raise conflict("An account with this email already exists.")
    user = User(
        email=email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role=Role.student,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: DbSession) -> TokenResponse:
    email = str(payload.email).lower()
    user = db.scalars(select(User).where(User.email == email)).first()
    if user is None or not user.is_active or not verify_password(
        payload.password, user.hashed_password
    ):
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    return _token_response(user)


@router.get("/me", response_model=UserPublic)
def me(user: CurrentUser) -> UserPublic:
    return UserPublic.model_validate(user)
