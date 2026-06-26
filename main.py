from fastapi import FastAPI
from app.routers.auth import router as auth_router
from app.routers.health import router as health_router
from app.routers.ai import router as ai_router

app = FastAPI(title="BMI & Calorie Tracker")
app.include_router(auth_router)
app.include_router(health_router)
app.include_router(ai_router)
