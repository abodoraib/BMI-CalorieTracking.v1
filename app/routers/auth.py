import secrets
import os
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.database import get_session
from app.models.user import User
from app.security import (
    verify_password,
    hash_password,
    create_access_token,
    get_current_user,
)
from app.routers.schemas import RegisterRequest, LoginRequest

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Base URL used for constructing the mock verification link
APP_BASE_URL = os.getenv("APP_BASE_URL", "http://localhost:8000")


# ------------------------------------------------------------------
# 1. POST /auth/register
# ------------------------------------------------------------------
@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(
    body: RegisterRequest,
    db: Session = Depends(get_session),
):
    # --- Guard: duplicate email ---
    existing = db.query(User).filter(User.email == body.email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # --- Hash password & generate verification token ---
    hashed = hash_password(body.password)
    verification_token = secrets.token_urlsafe(32)

    user = User(
        email=body.email,
        hashed_password=hashed,
        is_verified=False,
        verification_token=verification_token,
        age=body.age,
        gender=body.gender,
        activity_level=body.activity_level,
        height=body.height,
        weight=body.weight,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # --- Build mock verification link ---
    verification_link = f"{APP_BASE_URL}/auth/verify?token={verification_token}"

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "message": "User registered. Please verify your email.",
            "verification_link": verification_link,
            "user_id": user.id,
        },
    )


# ------------------------------------------------------------------
# 2. GET /auth/verify
# ------------------------------------------------------------------
@router.get("/verify")
def verify_email(
    token: str,
    db: Session = Depends(get_session),
):
    user = db.query(User).filter(User.verification_token == token).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token",
        )

    if user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already verified",
        )

    user.is_verified = True
    user.verification_token = None  # consume the token
    db.commit()

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"message": "Email verified successfully"},
    )


# ------------------------------------------------------------------
# 3. POST /auth/login
# ------------------------------------------------------------------
@router.post("/login")
def login(
    body: LoginRequest,
    db: Session = Depends(get_session),
):
    user = db.query(User).filter(User.email == body.email).first()
    if user is None or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. Please verify before logging in.",
        )

    access_token = create_access_token(data={"sub": user.email})

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"access_token": access_token, "token_type": "bearer"},
    )


# ------------------------------------------------------------------
# 4. DELETE /auth/account
# ------------------------------------------------------------------
@router.delete("/account")
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    user_id = current_user.id
    user_email = current_user.email

    # cascade="all, delete-orphan" on food_logs + ondelete="CASCADE" on FK
    # will remove FoodLog rows automatically when the User row is deleted.
    db.delete(current_user)
    db.commit()

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "message": f"Account '{user_email}' (id={user_id}) has been permanently deleted.",
        },
    )
