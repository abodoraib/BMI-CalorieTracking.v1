"""Health calculation and food-logging API routes."""

from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_session
from app.models.user import User
from app.models.food_log import FoodLog
from app.security import get_current_user
from app.health_utils import compute_bmi, compute_daily_calorie_target
import httpx
from app.routers.schemas import (
    DashboardSummaryResponse,
    FoodLogCreateRequest,
    FoodLogCreateResponse,
    FoodHistoryResponse,
    FoodLogDaySummary,
    FoodLookupResponse,
)
from app.schemas import UserUpdate, UserProfileResponse

router = APIRouter(prefix="/api", tags=["Health & Food"])


# ======================================================================
# 1. GET /api/dashboard/summary
# ======================================================================

@router.get(
    "/dashboard/summary",
    response_model=DashboardSummaryResponse,
    status_code=status.HTTP_200_OK,
)
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Return current BMI, daily calorie target, and calories consumed today."""
    # -- BMI ----------------------------------------------------------
    bmi_data = None
    if current_user.height and current_user.weight:
        bmi = compute_bmi(current_user.weight, current_user.height)
        bmi_data = {"bmi_score": bmi["bmi_score"], "bmi_class": bmi["bmi_class"]}

    # -- Daily calorie target -----------------------------------------
    calorie_target = None
    if (
        current_user.age
        and current_user.gender
        and current_user.height
        and current_user.weight
    ):
        target = compute_daily_calorie_target(
            age=current_user.age,
            gender=current_user.gender,
            height_cm=current_user.height,
            weight_kg=current_user.weight,
            activity_level=current_user.activity_level,
        )
        calorie_target = {"daily_target": target}

    # -- Today's calories, macros, and log count -------------------------
    start_of_day = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    end_of_day = start_of_day + timedelta(days=1)

    result = (
        db.query(
            func.sum(FoodLog.calories),
            func.sum(FoodLog.protein),
            func.sum(FoodLog.carbs),
            func.sum(FoodLog.fat),
            func.count(FoodLog.id),
        )
        .filter(
            FoodLog.user_id == current_user.id,
            FoodLog.timestamp >= start_of_day,
            FoodLog.timestamp < end_of_day,
        )
        .first()
    )
    calories_consumed = result[0] if result[0] is not None else 0.0
    protein = result[1] if result[1] is not None else 0.0
    carbs = result[2] if result[2] is not None else 0.0
    fat = result[3] if result[3] is not None else 0.0
    logs_today = result[4] if result[4] is not None else 0

    return DashboardSummaryResponse(
        bmi=bmi_data,
        daily_calorie_target=calorie_target,
        calories_consumed_today=calories_consumed,
        protein_today=protein,
        carbs_today=carbs,
        fat_today=fat,
        logs_today=logs_today,
    )


# ======================================================================
# 2. GET /api/profile
# ======================================================================

@router.get(
    "/profile",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
)
def get_profile(
    current_user: User = Depends(get_current_user),
):
    """Return the authenticated user's profile details."""
    return current_user


# ======================================================================
# 3. PUT /api/profile
# ======================================================================

@router.put(
    "/profile",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
)
def update_profile(
    body: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Update profile fields (age, gender, activity level, height, weight, mobile)."""
    updates = body.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update.",
        )
    for field, value in updates.items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return current_user


# ======================================================================
# 4. POST /api/food/log
# ======================================================================

@router.post(
    "/food/log",
    response_model=FoodLogCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_food_log(
    body: FoodLogCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Manually create a food log entry for the authenticated user."""
    log = FoodLog(
        user_id=current_user.id,
        food_name=body.food_name,
        calories=body.calories,
        protein=body.protein,
        carbs=body.carbs,
        fat=body.fat,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "message": f"Food log '{body.food_name}' added successfully.",
            "food_log_id": log.id,
        },
    )


# ======================================================================
# 5. GET /api/food/history
# ======================================================================

@router.get(
    "/food/history",
    response_model=FoodHistoryResponse,
    status_code=status.HTTP_200_OK,
)
def get_food_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Return the last 30 days of food logs grouped by day."""
    end_date = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    start_date = end_date - timedelta(days=29)

    logs = (
        db.query(FoodLog)
        .filter(
            FoodLog.user_id == current_user.id,
            FoodLog.timestamp >= start_date,
            FoodLog.timestamp < end_date + timedelta(days=1),
        )
        .order_by(FoodLog.timestamp.desc())
        .all()
    )

    # Group by date string (YYYY-MM-DD)
    grouped: dict[str, list[dict]] = {}
    for entry in logs:
        date_str = entry.timestamp.strftime("%Y-%m-%d")
        grouped.setdefault(date_str, []).append({
            "id": entry.id,
            "food_name": entry.food_name,
            "calories": entry.calories,
            "protein": entry.protein,
            "carbs": entry.carbs,
            "fat": entry.fat,
            "timestamp": entry.timestamp.isoformat(),
        })

    history: list[dict] = []
    for date_str, entries in sorted(grouped.items(), reverse=True):
        total_cal = sum(e["calories"] for e in entries)
        history.append(
            FoodLogDaySummary(
                date=date_str,
                logs=entries,
                total_calories=total_cal,
            ).model_dump()
        )

    return FoodHistoryResponse(history=history)


# ======================================================================
# 6. GET /api/food/barcode/{barcode_id}
# ======================================================================

_OPEN_FOOD_FACTS_URL = "https://world.openfoodfacts.net/api/v2/product/{barcode_id}"


def _convert_kj_to_kcal(kj: float) -> float:
    """Convert kilojoules to kilocalories (1 kcal = 4.184 kJ)."""
    return round(kj / 4.184, 2)


def _parse_nutriments(nutriments: dict) -> dict:
    """Extract and normalize nutrition values per 100g from nutriments payload."""
    def _safe_get(key: str) -> float | None:
        val = nutriments.get(key)
        if val is None or (isinstance(val, str) and val.lower() in ("null", "none", "")):
            return None
        try:
            return float(val)
        except (TypeError, ValueError):
            return None

    energy_kj = _safe_get("energy-kj_100g") or _safe_get("energy-kj_per_100g")
    energy_kcal = _safe_get("energy-kcal_100g") or _safe_get("energy-kcal_per_100g")

    # Prefer kcal; if only kJ is available, convert it.
    if energy_kcal is not None:
        pass  # use kcal as-is
    elif energy_kj is not None:
        energy_kcal = _convert_kj_to_kcal(energy_kj)

    return {
        "calories_per_100g": energy_kcal,
        "protein_per_100g": _safe_get("proteins_100g"),
        "carbs_per_100g": _safe_get("carbohydrates_100g"),
        "fat_per_100g": _safe_get("fat_100g"),
    }


@router.get(
    "/food/barcode/{barcode_id}",
    response_model=FoodLookupResponse,
    status_code=status.HTTP_200_OK,
)
def lookup_food_by_barcode(barcode_id: str):
    """Fetch product nutrition data from Open Food Facts and return a normalized payload."""
    url = _OPEN_FOOD_FACTS_URL.format(barcode_id=barcode_id)

    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url)
            response.raise_for_status()
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Request to Open Food Facts timed out. Please try again later.",
        )
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product with barcode '{barcode_id}' not found in Open Food Facts.",
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Upstream HTTP error from Open Food Facts: {exc.response.status_code}",
        )
    except httpx.RequestError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach Open Food Facts. Check your network connection.",
        )

    # ---- Parse JSON safely ----
    try:
        data = response.json()
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Received invalid JSON from Open Food Facts.",
        )

    status_code = data.get("status", 1)
    if status_code != 1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with barcode '{barcode_id}' not found.",
        )

    product = data.get("product", {})
    nutriments = product.get("nutriments", {}) or {}
    nutriscore = product.get("nutriscore_data", {}) or {}

    nutrients = _parse_nutriments(nutriments)

    return FoodLookupResponse(
        product_name=product.get("product_name") or product.get("product_name_en"),
        nutriscore=nutriscore.get("grade") if nutriscore else None,
        **nutrients,
    )
