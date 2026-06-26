from app.database import Base
from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    age = Column(Integer, nullable=True)
    gender = Column(String(50), nullable=True)
    activity_level = Column(String(50), nullable=True)
    height = Column(Float, nullable=True)
    weight = Column(Float, nullable=True)
    mobile_number = Column(String(20), nullable=True)
    google_oauth_id = Column(String(255), nullable=True, unique=True)
    google_ai_api_key = Column(Text, nullable=True)
    verification_token = Column(String(255), nullable=True, unique=True)

    food_logs = relationship(
        "FoodLog", back_populates="user", cascade="all, delete-orphan"
    )
