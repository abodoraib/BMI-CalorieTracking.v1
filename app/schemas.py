from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class UserBase(BaseModel):
    email: str
    age: Optional[int] = None
    gender: Optional[str] = None
    activity_level: Optional[str] = None
    height: Optional[float] = None
    weight: Optional[float] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    age: Optional[int] = None
    gender: Optional[str] = None
    activity_level: Optional[str] = None
    height: Optional[float] = None
    weight: Optional[float] = None
    mobile_number: Optional[str] = None


class FoodLogBase(BaseModel):
    food_name: str
    calories: float
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fat: Optional[float] = None


class FoodLogCreate(FoodLogBase):
    pass


class FoodLogUpdate(BaseModel):
    food_name: Optional[str] = None
    calories: Optional[float] = None
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fat: Optional[float] = None


class UserResponse(UserBase):
    id: int
    email: str
    is_verified: bool
    created_at: datetime
    mobile_number: Optional[str] = None

    class Config:
        from_attributes = True


class UserProfileResponse(BaseModel):
    """Public profile view returned by GET/PUT /api/profile."""

    id: int
    email: str
    age: Optional[int] = None
    gender: Optional[str] = None
    activity_level: Optional[str] = None
    height: Optional[float] = None
    weight: Optional[float] = None
    mobile_number: Optional[str] = None

    class Config:
        from_attributes = True


class FoodLogResponse(FoodLogBase):
    id: int
    user_id: int
    timestamp: datetime

    class Config:
        from_attributes = True
