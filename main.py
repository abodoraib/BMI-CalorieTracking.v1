"""FastAPI application entrypoint.

Run with:
    uvicorn main:app --reload
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.routers.auth import router as auth_router
from app.routers.health import router as health_router
from app.routers.ai import router as ai_router
from app.database import engine, Base
from app.models import User, FoodLog  # noqa: F401 - registers models for create_all

BASE_DIR = Path(__file__).resolve().parent

app = FastAPI(title="BMI & Calorie Tracker")
app.include_router(auth_router)
app.include_router(health_router)
app.include_router(ai_router)

# Ensure tables exist on startup (init_db.py remains available for seeding).
Base.metadata.create_all(bind=engine)


@app.get("/", include_in_schema=False)
def index():
    """Serve the main dashboard SPA."""
    return FileResponse(BASE_DIR / "dashboard.html")


# Serve the static frontend assets (dashboard.html, dashboard.js, styles.css,
# index.html, barcode-scanner.js) at the root path. API routes above take
# precedence; anything unmatched falls through to static files.
app.mount("/", StaticFiles(directory=str(BASE_DIR), html=True), name="static")
