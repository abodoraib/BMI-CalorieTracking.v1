from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    # Optional profile fields collected at sign-up (all may be filled in later).
    age: Optional[int] = None
    gender: Optional[str] = None
    activity_level: Optional[str] = None
    height: Optional[float] = None
    weight: Optional[float] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AccountDeleteResponse(BaseModel):
    message: str


# ======================================================================
# Health / Dashboard schemas
# ======================================================================


class BmiResult(BaseModel):
    bmi_score: float
    bmi_class: str


class CalorieTargetResult(BaseModel):
    daily_target: float


class DashboardSummaryResponse(BaseModel):
    bmi: Optional[BmiResult] = None
    daily_calorie_target: Optional[CalorieTargetResult] = None
    calories_consumed_today: float
    protein_today: float = 0.0
    carbs_today: float = 0.0
    fat_today: float = 0.0
    logs_today: int = 0


class FoodLogCreateRequest(BaseModel):
    food_name: str
    calories: float
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fat: Optional[float] = None


class FoodLogCreateResponse(BaseModel):
    message: str
    food_log_id: int


# ======================================================================
# Food history schemas
# ======================================================================


class FoodLogDaySummary(BaseModel):
    date: str
    logs: List[dict]
    total_calories: float


class FoodHistoryResponse(BaseModel):
    history: List[FoodLogDaySummary]


# ======================================================================
# Food barcode lookup schemas
# ======================================================================


class FoodLookupResponse(BaseModel):
    product_name: Optional[str] = None
    calories_per_100g: Optional[float] = None
    protein_per_100g: Optional[float] = None
    carbs_per_100g: Optional[float] = None
    fat_per_100g: Optional[float] = None
    nutriscore: Optional[str] = None
