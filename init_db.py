"""
Database initialization script.
Creates all tables defined in SQLAlchemy models.
Run this once to set up the database:
    python init_db.py
"""
from app.database import engine, Base, SessionLocal
from app.models import User, FoodLog  # noqa: F401 - imported for model registration


def init_db():
    Base.metadata.create_all(bind=engine)
    print("All tables created successfully.")

    # Create a seed user for testing (optional)
    session = SessionLocal()
    try:
        existing = session.query(User).filter_by(email="demo@example.com").first()
        if existing is None:
            import bcrypt
            hashed = bcrypt.hashpw("demo123".encode(), bcrypt.gensalt()).decode()
            seed_user = User(
                email="demo@example.com",
                hashed_password=hashed,
                is_verified=True,
                age=25,
                gender="male",
                activity_level="moderate",
                height=175.0,
                weight=70.0,
            )
            session.add(seed_user)
            session.commit()
            print(f"Seed user created: demo@example.com / demo123")
        else:
            print("Seed user already exists.")
    finally:
        session.close()


if __name__ == "__main__":
    init_db()
