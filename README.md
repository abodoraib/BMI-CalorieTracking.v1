# BMI & Calorie Tracker

A lightweight, local-first health tracking application built with **FastAPI** and vanilla JavaScript. Track your Body Mass Index (BMI), log daily meals, monitor 30-day caloric trends, and leverage **Google Gemini AI** for image-based food recognition or **Open Food Facts** for barcode-scanned nutrition lookup — all running entirely on your machine.

---

## ✨ Features

- **JWT Multi-Stage Authentication** — Secure register → email verification → login flow with bcrypt password hashing and short-lived Bearer tokens.
- **BMI Calculation & Classification** — Automatic BMI scoring with seven clinical categories (Severely Underweight through Obese Class III), calculated on every dashboard load.
- **Mifflin-St Jeor Calorie Targeting** — Personalized daily calorie budget derived from age, gender, height, weight, and activity level.
- **30-Day Calorie History Chart** — Chart.js doughnut ring (daily budget) and line/bar hybrid chart (historical consumed vs. target trend).
- **Barcode Food Lookup** — Scan or upload a barcode image to fetch real-time nutrition data from the Open Food Facts API (automatic kJ-to-kcal conversion).
- **AI-Powered Food Recognition** — Upload a food photo and let **Google Gemini 2.5 Flash** return structured nutritional analysis (calories, protein, carbs, fat, confidence score) using JSON schema-constrained output.
- **Cascading Data Deletion** — Strict account lifecycle: deleting a user automatically removes all associated food logs via SQLAlchemy `delete-orphan` and database `ON DELETE CASCADE`.
- **Responsive Tailwind CSS Dashboard** — Single-page app with tabbed navigation (Progress / 30-Day Chart / Profile), dark danger-zone controls, and mobile-first layout.
- **Hardware Camera Integration** — Live rear-camera barcode scanning via `html5-qrcode` with file-upload fallback.

---

## 🛠️ Tech Stack

| Category        | Technologies                                                                 |
| --------------- | ---------------------------------------------------------------------------- |
| **Backend**     | Python 3.10+, FastAPI, SQLAlchemy 2.x                                        |
| **Frontend**    | Vanilla HTML5, CSS3 (Tailwind CSS 3.x CDN), Chart.js 4.x, JavaScript (ES6+)  |
| **Database**    | SQLite (local `health_tracker.db`), PostgreSQL-compatible (configured)       |
| **AI / APIs**   | Google Gemini 2.5 Flash (`google-genai`), Open Food Facts public API         |
| **Security**    | PyJWT (`python-jose`), bcrypt, OAuth2 / Bearer token scheme                  |
| **Scanning**    | html5-qrcode (barcode capture via webcam or file upload)                     |

---

## 📋 Prerequisites

| Requirement | Details |
|---|---|
| **Python** | Version **3.10** or higher |
| **pip** | Python package installer (usually bundled with Python) |
| **Web Browser** | Modern browser (Chrome, Edge, Firefox, Safari) with **camera permissions** for barcode scanning |
| **Google AI Studio Key** | *(Optional)* Free API key from [aistudio.google.com](https://aistudio.google.com) for AI image recognition |

---

## 💻 Installation & Setup Guide

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/BMI-Calorie-Tracking.git
cd BMI-Calorie-Tracking
```

### 2. Create a Python Virtual Environment

```bash
python3 -m venv venv

# Linux / macOS
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

**Installed packages:** `fastapi`, `sqlalchemy`, `pydantic[email]`, `python-multipart`, `python-jose[cryptography]`, `python-dotenv`, `google-genai`, `bcrypt`, `httpx`

### 4. Initialize the Database

```bash
python init_db.py
```

This creates the `health_tracker.db` SQLite file and the `users` / `food_logs` tables. A demo seed account (`demo@example.com` / `demo123`) is created on first run.

### 5. Start the FastAPI Backend

```bash
uvicorn main:app --reload
```

The server starts at **`http://localhost:8000`**. Visit **`http://localhost:8000/docs`** for the auto-generated Swagger API documentation.

### 6. Open the Frontend

Open **`index.html`** (Barcode Scanner) or **`dashboard.html`** (Main Dashboard) in your web browser by double-clicking the file or dragging it into a browser window.

> **Note:** Because this app uses `window.location.origin` for API calls, serve the HTML files via a local HTTP server to avoid CORS issues:
>
> ```bash
> python3 -m http.server 8080 --directory .
> ```
> Then visit `http://localhost:8080/dashboard.html`.

---

## ⚙️ Environment Variables / Configuration

Create a `.env` file in the project root (a template is provided). The application reads these values via `python-dotenv`.

```env
# JWT Signing Key — generate a strong key for production:
#   python -c "import secrets; print(secrets.token_urlsafe(48))"
SECRET_KEY=your-super-secret-jwt-key-change-me-in-production

# Token lifetime in minutes
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Application base URL (used for mock verification link)
APP_BASE_URL=http://localhost:8000
```

### AI API Key Configuration

The Google AI API key is **not** set in `.env`. Instead, it is managed per-user through the application:

1. Log in to the dashboard and navigate to the **Profile** tab.
2. Paste your key into the **API Configuration** field and click **Save Key**.
3. The key is stored in the `google_ai_api_key` column of your user record.

Alternatively, the `POST /api/ai/recognize-image` endpoint accepts a per-request **`X-Google-AI-Key`** header, which takes priority over the saved key.

---

## 🔒 Security & Privacy

### Local-First Data Storage

All health data — user profiles, BMI records, and food logs — is stored in a **local SQLite database** (`health_tracker.db`) on your machine. No health data is transmitted to any external server. The only outbound network calls are to **Open Food Facts** (barcode lookups) and **Google Gemini** (image recognition), both initiated explicitly by the user.

### Authentication & Authorization

- **Passwords** are hashed with **bcrypt** (cost factor 12) using the `python-bcrypt` library.
- **JWT access tokens** are signed with **HS256** using a secret key loaded from `.env`.
- Tokens expire after **30 minutes** (configurable via `ACCESS_TOKEN_EXPIRE_MINUTES`).
- Protected endpoints use FastAPI's `Depends(get_current_user)` dependency to enforce Bearer-token validation.

### Strict Account Lifecycle

Account deletion (`DELETE /auth/account`) performs a **cascading delete**:

- The `users` ORM relationship uses `cascade="all, delete-orphan"` on `food_logs`.
- The `food_logs.user_id` foreign key has `ondelete="CASCADE"` at the database level.

This ensures that deleting an account permanently removes the user and **every associated food log entry** with no orphaned data remaining.

---

## 📂 Project Structure

```
BMI-Calorie-Tracking/
├── .env                          # Environment variables (JWT key, token expiry)
├── .git/
├── health_tracker.db             # Local SQLite database (auto-created)
├── requirements.txt              # Python dependencies
│
├── main.py                       # FastAPI application entry point
├── init_db.py                    # Database initialization & seed user script
│
├── app/                          # Backend application package
│   ├── database.py               # SQLAlchemy engine, session, Base
│   ├── health_utils.py           # BMI & calorie calculation utilities
│   ├── schemas.py                # Pydantic base models
│   ├── security.py               # JWT creation/verification, bcrypt hashing
│   │
│   ├── models/                   # SQLAlchemy ORM models
│   │   ├── __init__.py
│   │   ├── user.py               # User table (auth + profile)
│   │   └── food_log.py           # Food log table (linked to User)
│   │
│   └── routers/                  # API route handlers
│       ├── __init__.py
│       ├── auth.py               # Register, verify, login, delete-account
│       ├── health.py             # Dashboard summary, food log, history, barcode lookup
│       ├── ai.py                 # AI API key management & Gemini image recognition
│       └── schemas.py            # Route-level Pydantic request/response models
│
├── index.html                    # Landing / barcode scanner page
├── dashboard.html                # Main dashboard (auth + metrics + history + profile)
├── styles.css                    # Global stylesheet
├── dashboard.js                  # Dashboard SPA: auth, charts, meal logging
└── barcode-scanner.js            # Barcode scanner module (html5-qrcode wrapper)
```

---

## 🌐 API Endpoints Overview

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create a new account (returns verification link) |
| `GET` | `/auth/verify?token=<token>` | Verify email address |
| `POST` | `/auth/login` | Login and receive JWT access token |
| `DELETE` | `/auth/account` | Permanently delete account and all food logs |

### Health & Food

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard/summary` | Current BMI, calorie target, today's consumed calories |
| `POST` | `/api/food/log` | Manually log a food entry |
| `GET` | `/api/food/history` | 30-day food log history grouped by day |
| `GET` | `/api/food/barcode/<barcode_id>` | Look up product nutrition via Open Food Facts |

### AI Image Recognition

| Method | Endpoint | Description |
|---|---|---|
| `PUT` | `/api/ai/api-key` | Save Google AI API key to user profile |
| `POST` | `/api/ai/recognize-image` | Upload food photo → structured nutrition analysis |

> All `api/*` and `auth/account` endpoints require a valid **Bearer token** in the `Authorization` header.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to open a [GitHub Issue](../../../issues) or submit a pull request.

For local development, ensure you have the dependencies from `requirements.txt` installed and run the database initializer before starting the server.

---

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

*Built with ❤️ using FastAPI, Tailwind CSS, and Google Gemini.*
