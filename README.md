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
  - Containerized with Docker and Docker Compose.
  - Production WSGI (`gunicorn`) with multi-worker timeouts for heavy PDF extraction.
  - Nginx reverse proxy with gzip compression and client-side routing.
  - Pre-configured single-container mode for Render, Railway, Cloud Run, and Fly.io.

---

## 📂 Project Structure

```
marksheet-extractor/
├── backend/
│   ├── instance/              # SQLite database storage (db.sqlite)
│   ├── uploads/               # Uploaded PDF marksheets & cached JSON
│   ├── app.py                 # Flask factory, API endpoints & static file server
│   ├── models.py              # SQLAlchemy database models (Upload, Student, Mark)
│   ├── parsing_utils.py       # PDF extraction logic (pdfplumber + Tesseract OCR)
│   ├── wsgi.py                # Production WSGI entry point
│   ├── requirements.txt       # Python dependencies (Flask, Gunicorn, Pillow, etc.)
│   ├── Dockerfile             # Backend container image with Tesseract OCR
│   ├── .dockerignore
│   └── .env.example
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
│   ├── nginx.conf             # Production Nginx reverse proxy config
│   ├── Dockerfile             # Multi-stage frontend container image
│   ├── .dockerignore
│   └── .env.example
├── .github/
│   └── workflows/
│       └── ci.yml             # GitHub Actions CI & build verification
├── docker-compose.yml         # Full-stack multi-container orchestration
├── Dockerfile                 # Unified single-container PaaS deployment
├── Procfile                   # Process file for Heroku / Railway
├── railway.json               # Railway deployment configuration
├── render.yaml                # Render Blueprint configuration
├── DEPLOYMENT.md              # In-depth production deployment guide
├── .env.example               # Root environment variable template
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start (Development)

### Prerequisites
- Node.js 18+ & npm
- Python 3.10+
- Tesseract OCR (Optional for scanned PDFs):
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

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Build and run containers
docker compose up -d --build

# 3. Access web application
# Frontend: http://localhost:80
# API Health: http://localhost:80/api/health
```

---

## ☁️ Cloud Deployment

Detailed step-by-step instructions for **Render**, **Railway**, **Google Cloud Run**, **Vercel**, and **Linux VPS** are available in [DEPLOYMENT.md](file:///e:/marksheet-extractor/marksheet-extractor/DEPLOYMENT.md).

---

## 📄 License
MIT
