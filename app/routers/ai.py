import io
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_session
from app.models.user import User
from app.security import get_current_user

router = APIRouter(prefix="/api/ai", tags=["AI Image Recognition"])


# ── PUT /api/ai/api-key — Save Google AI API Key ────────────────────────────

@router.put(
    "/api-key",
    status_code=status.HTTP_200_OK,
)
def save_api_key(
    body: ApiKeyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Save the user's Google AI API key to their profile."""
    if not body.api_key or body.api_key.strip() == "":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API key cannot be empty.",
        )
    current_user.google_ai_api_key = body.api_key.strip()
    db.commit()
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"message": "API key saved successfully."},
    )


# ── API Key Management ────────────────────────────────────────────────────────

class ApiKeyRequest(BaseModel):
    api_key: str


# ── Structured Output Schema ─────────────────────────────────────────────────

class NutrientAnalysis(BaseModel):
    food_name: str = Field(..., description="Name of the recognized food item")
    estimated_calories: int = Field(..., ge=0, description="Estimated calorie count")
    protein_g: float = Field(..., ge=0.0, description="Protein in grams")
    carbs_g: float = Field(..., ge=0.0, description="Carbohydrates in grams")
    fat_g: float = Field(..., ge=0.0, description="Fat in grams")
    confidence_score: float = Field(
        ..., ge=0.0, le=1.0, description="Model confidence (0.0 - 1.0)"
    )


# ── Prompt ────────────────────────────────────────────────────────────────────

IMAGE_PROMPT = (
    "Analyze this food photo and return a JSON object with nutritional "
    "information. Respond ONLY with valid JSON matching this schema:\n"
    "{\n"
    '  "food_name": string,\n'
    '  "estimated_calories": integer,\n'
    '  "protein_g": number,\n'
    '  "carbs_g": number,\n'
    '  "fat_g": number,\n'
    '  "confidence_score": number (0.0-1.0)\n'
    "}\n"
    "Do not include any explanation or markdown formatting — just the JSON object."
)

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/bmp",
    "image/tiff",
}

MAX_IMAGE_BYTES = 20 * 1024 * 1024  # 20 MB


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post(
    "/recognize-image",
    responses={200: {"model": NutrientAnalysis}},
)
async def recognize_food_image(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
    x_google_ai_key: Optional[str] = Header(None, alias="X-Google-AI-Key"),
) -> NutrientAnalysis:
    """
    Analyze a food photo using Gemini 2.5 Flash with structured output.

    API key resolution order:
      1. `X-Google-AI-Key` request header (user-provided, takes priority)
      2. `google_ai_api_key` column on the current user's DB record
    """

    # --- Validate MIME type ---------------------------------------------------
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported image type: '{file.content_type}'. "
                f"Accepted types: {', '.join(sorted(ALLOWED_MIME_TYPES))}"
            ),
        )

    # --- Read & size-check ----------------------------------------------------
    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the 20 MB limit.",
        )

    # --- Resolve API key ------------------------------------------------------
    api_key: Optional[str] = x_google_ai_key
    if not api_key:
        api_key = current_user.google_ai_api_key
    if not api_key or api_key.strip() == "":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=(
                "No Google AI API key provided. "
                "Either send an `X-Google-AI-Key` header or save a key "
                "in your user profile."
            ),
            headers={"WWW-Authenticate": "Bearer"},
        )

    api_key = api_key.strip()

    # --- Call Gemini ----------------------------------------------------------
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)

        file_upload = client.files.upload(
            file=io.BytesIO(raw_bytes),
            config=types.UploadFileConfig(mime_type=file.content_type or "image/jpeg"),
        )

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[file_upload, IMAGE_PROMPT],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=NutrientAnalysis,
            ),
        )

        # Parse the structured output from the text response
        parsed = NutrientAnalysis.model_validate_json(response.text.strip())

        return JSONResponse(
            status_code=200,
            content=parsed.model_dump(),
        )

    except ImportError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "The google-genai SDK is not installed. "
                "Run: pip install google-genai"
            ),
        )

    except HTTPException:
        # Re-raise our own HTTPException (already handled above)
        raise

    except Exception as exc:
        error_msg = str(exc).lower()

        # Dead / invalid API key
        if any(kw in error_msg for kw in (
            "api key", "unauthorized", "401", "invalid api key", "not found",
        )):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or revoked Google AI API key.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Quota exceeded
        if any(kw in error_msg for kw in (
            "quota", "429", "rate limit", "rate exceeded", "billing",
        )):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Google AI quota exceeded or billing issue. Please check your Google AI account.",
            )

        # Bad / corrupt image
        if any(kw in error_msg for kw in (
            "invalid image", "bad image", "decode error", "corrupt", "malformed",
        )):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The image file appears to be corrupt or unreadable.",
            )

        # Structured output parse failure
        if any(kw in error_msg for kw in (
            "json", "schema", "parse", "validation",
        )):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="The AI model returned an unexpected response. Please try again.",
            )

        # Fallback
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI recognition failed: {exc}",
        )
