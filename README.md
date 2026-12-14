# Student Marksheet Extractor

A full-stack web application for extracting student grades from PDF marksheets (both digitally generated and scanned via OCR), previewing and confirming extracted data, persisting records to a relational database, and exporting clean spreadsheets.

---

## 🌟 Key Features

- **Multi-Modal PDF Extraction**:
  - Structured table parsing using `pdfplumber`.
  - Fallback OCR extraction using `pytesseract` and Pillow for scanned documents.
- **Interactive Verification**:
  - Live data preview table before committing records to the database.
  - Extraction warning and error visibility.
- **Data Management**:
  - Persistent storage in SQLite or PostgreSQL using SQLAlchemy.
  - One-click export to Excel (`.xlsx`) via pandas and openpyxl.
- **Production-Ready Deployment**:
  - Multi-container architecture with Docker Compose.
  - Production WSGI (`gunicorn`) with multi-worker timeouts for heavy PDF extraction.
  - Nginx reverse proxy with gzip compression and client-side routing.

---

## 📂 Project Structure

```
marksheet-extractor/
├── backend/
│   ├── uploads/               # Uploaded PDF marksheets & runtime cache
│   ├── app.py                 # Flask app factory, API endpoints & handlers
│   ├── models.py              # SQLAlchemy database models (Upload, Student, Mark)
│   ├── parsing_utils.py       # PDF extraction logic (pdfplumber + Tesseract OCR)
│   ├── wsgi.py                # Production WSGI entry point
│   ├── requirements.txt       # Python dependencies (Flask, Gunicorn, Pillow, etc.)
│   └── Dockerfile             # Backend container image with Tesseract OCR
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Upload.jsx         # Upload & preview workflow component
│   │   │   └── StudentsTable.jsx  # Student marks table, search & Excel export
│   │   ├── api.js             # Centralized Axios client with environment base URL
│   │   ├── App.jsx            # Main application layout with health indicator
│   │   ├── main.jsx           # React DOM entry point
│   │   └── index.css          # Tailwind CSS styling
│   ├── index.html
│   ├── vite.config.js         # Vite configuration with local API dev proxy
│   ├── tailwind.config.cjs    # Tailwind CSS configuration
│   ├── postcss.config.cjs     # PostCSS plugins
│   ├── package.json           # Frontend dependencies (React 18, Vite 5, Tailwind 3)
│   ├── package-lock.json      # Locked dependencies for reproducible builds
│   ├── nginx.conf             # Production Nginx reverse proxy config
│   └── Dockerfile             # Multi-stage frontend container image
├── docker-compose.yml         # Full-stack multi-container orchestration
├── .dockerignore              # Docker build exclusions
├── .env.example               # Environment variables template
├── .gitignore                 # Git exclusions (node_modules, caches, db)
└── README.md
```

---

## 🚀 Quick Start (Development)

### Prerequisites
- Node.js 18+ & npm
- Python 3.10+
- Tesseract OCR (Optional, required for scanned PDFs):
  - Windows: [UB-Mannheim/tesseract](https://github.com/UB-Mannheim/tesseract/wiki)
  - Ubuntu/Debian: `sudo apt-get install tesseract-ocr tesseract-ocr-eng`
  - macOS: `brew install tesseract`

### 1. Backend Setup
```bash
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
python app.py
```
Backend runs on `http://localhost:5000`.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`. Requests to `/api/*` are automatically proxied to the backend.

---

## 🐳 Quick Start (Production via Docker Compose)

The easiest way to run the entire stack in production:

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Build and run containers
docker compose up -d --build

# 3. Access web application
# Frontend: http://localhost:80
# API Health: http://localhost:80/api/health
```

To stop containers:
```bash
docker compose down
```

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` and adjust as needed:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SECRET_KEY` | `marksheet-production-secret-key` | Cryptographic secret for Flask sessions. |
| `DATABASE_URL` | `sqlite:////app/instance/db.sqlite` | SQLite or PostgreSQL database connection string. |
| `CORS_ORIGINS` | `*` | Allowed CORS origins for external frontends. |
| `MAX_CONTENT_LENGTH_MB` | `25` | Maximum upload size for PDF files (in MB). |
| `FRONTEND_PORT` | `80` | Port for the Nginx frontend web server. |
| `BACKEND_PORT` | `5000` | Port for the Gunicorn backend API. |
| `VITE_API_BASE_URL` | *(empty)* | Custom backend URL if frontend is hosted separately. |

---

## 📄 License
MIT

