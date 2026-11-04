# Production Deployment Guide: Student Marksheet Extractor

This guide provides end-to-end instructions for deploying the **Student Marksheet Extractor** application across various environments (Docker Compose, Single-Container PaaS, Split Cloud Hosting, and Traditional Linux VPS).

---

## 1. Project Architecture Overview

```
                          ┌────────────────────────┐
                          │   Client Web Browser   │
                          └───────────┬────────────┘
                                      │
                         HTTP / HTTPS (Port 80/443)
                                      │
              ┌───────────────────────┴───────────────────────┐
              │                                               │
    [Docker Compose Mode]                           [Single Container Mode]
              │                                               │
   ┌──────────┴──────────┐                         ┌──────────┴──────────┐
   │ Nginx Alpine Proxy  │                         │  Unified Container  │
   │ - Static React App  │                         │  - Built React App  │
   │ - Reverse Proxy     │                         │  - Gunicorn Server  │
   └──────────┬──────────┘                         │  - Tesseract OCR    │
              │ http://backend:5000                └──────────┬──────────┘
              ▼                                               ▼
   ┌─────────────────────┐                         ┌─────────────────────┐
   │    Flask Backend    │                         │    Flask Backend    │
   │ - Gunicorn WSGI     │                         │ - Gunicorn WSGI     │
   │ - pdfplumber + OCR  │                         │ - pdfplumber + OCR  │
   │ - SQLAlchemy        │                         │ - SQLAlchemy        │
   └──────────┬──────────┘                         └──────────┬──────────┘
              │                                               │
              ▼                                               ▼
   ┌─────────────────────┐                         ┌─────────────────────┐
   │ Persistent Storage  │                         │ Persistent Storage  │
   │ - /app/instance (DB)│                         │ - /app/instance (DB)│
   │ - /app/uploads      │                         │ - /app/uploads      │
   └─────────────────────┘                         └─────────────────────┘
```

---

## 2. Production Enhancements Applied

1. **WSGI Production Server**: Replaced Flask's single-threaded development server with `gunicorn` (2+ workers, 120s timeout for heavy OCR parsing).
2. **Dynamic API Configuration**: Removed hardcoded `http://127.0.0.1:5000` URLs. Uses centralized Axios instance with configurable `VITE_API_BASE_URL` or relative `/api` paths.
3. **Data Normalization Bugfix**: Fixed crash when text-mode parsing returned scalar mark values instead of lists, and protected table rendering against null values.
4. **OCR System Dependencies**: Included `tesseract-ocr` and `tesseract-ocr-eng` in Docker builds so scanned PDFs can be parsed without runtime crashes.
5. **Security & Limits**: Added `MAX_CONTENT_LENGTH` (25MB default) to prevent disk exhaustion, configurable `CORS_ORIGINS`, and production `SECRET_KEY`.
6. **Dual Routing**: Backend supports both `/api/*` and `/*` route prefixes, ensuring compatibility with all reverse proxies, Nginx, or direct API access.
7. **Containerization**: Provided production-grade multi-stage Dockerfiles for both split microservices (`docker-compose.yml`) and single-container deployments (`Dockerfile`).

---

## 3. Environment Variables Reference

| Variable | Scope | Default | Description |
| :--- | :--- | :--- | :--- |
| `SECRET_KEY` | Backend | `marksheet-production-secret-key` | Secret key used for cryptographic signing. |
| `FLASK_ENV` | Backend | `production` | Set to `production` or `development`. |
| `PORT` | Backend | `5000` | Port for the backend application. |
| `DATABASE_URL` | Backend | `sqlite:///instance/db.sqlite` | Database URI (SQLite or PostgreSQL). |
| `UPLOAD_FOLDER` | Backend | `uploads` | Directory to store uploaded PDF files. |
| `MAX_CONTENT_LENGTH_MB`| Backend | `25` | Maximum upload size in megabytes. |
| `CORS_ORIGINS` | Backend | `*` | Allowed CORS origins (e.g. `https://myfrontend.com`). |
| `TESSERACT_CMD` | Backend | *(auto)* | Path to tesseract binary if not in system PATH. |
| `CLIENT_DIR` | Backend | *(auto)* | Path to frontend `dist` for unified single-container mode. |
| `VITE_API_BASE_URL` | Frontend | `""` (relative `/api`) | Remote backend URL (leave empty for same origin). |

---

## 4. Deployment Methods

### Option A: Docker Compose (Recommended for VPS / Self-Hosted)

Run both frontend (Nginx) and backend (Gunicorn) with automated networking, volumes, and health checks.

1. **Clone repository and configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env and change SECRET_KEY to a secure random string
   ```

2. **Build and start services**:
   ```bash
   docker compose up -d --build
   ```

3. **Verify running containers**:
   ```bash
   docker compose ps
   ```

4. **Access the application**:
   - Web UI: `http://<your-server-ip>:80`
   - API Health: `http://<your-server-ip>:80/api/health`

5. **Stop containers**:
   ```bash
   docker compose down
   ```

---

### Option B: Single Container PaaS (Render, Railway, Fly.io, Cloud Run)

Ideal for cloud platforms where deploying a single container is cheaper and easier to maintain.

#### Deploy on Render (`render.yaml`):
1. Connect your GitHub repository to [Render](https://render.com).
2. Create a new **Blueprint** and select this repository (or create a **Web Service** with Docker runtime).
3. The root `Dockerfile` and `render.yaml` will automatically:
   - Build the React frontend into static assets.
   - Install Python dependencies and `tesseract-ocr`.
   - Mount persistent storage under `/app/instance`.
   - Start Gunicorn serving both API and frontend on `$PORT`.

#### Deploy on Railway:
1. Create a new project on [Railway](https://railway.app).
2. Select **Deploy from GitHub repo**.
3. Railway automatically detects `railway.json` and builds the root `Dockerfile`.
4. Add a volume mounted to `/app/instance` and `/app/uploads` to persist data across deploys.

#### Deploy on Google Cloud Run:
```bash
# Build and submit image to Google Artifact Registry
gcloud builds submit --tag gcr.io/PROJECT_ID/marksheet-extractor

# Deploy to Cloud Run
gcloud run deploy marksheet-extractor \
  --image gcr.io/PROJECT_ID/marksheet-extractor \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --set-env-vars SECRET_KEY="your-secret-key"
```

---

### Option C: Split Hosting (Frontend on Vercel / Netlify + Backend on Cloud)

If you prefer hosting the React static frontend on Vercel/Netlify for global edge CDN distribution:

#### 1. Deploy Backend:
- Deploy the `backend/` directory using `backend/Dockerfile` to Render, Railway, or Fly.io.
- Note the public backend URL (e.g., `https://marksheet-api.onrender.com`).
- Set backend environment variable `CORS_ORIGINS=https://your-frontend.vercel.app`.

#### 2. Deploy Frontend (Vercel / Netlify):
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment Variable:
  - `VITE_API_BASE_URL=https://marksheet-api.onrender.com`

---

### Option D: Traditional Linux Server (Ubuntu / Debian VPS)

#### 1. System Dependencies
```bash
sudo apt-get update
sudo apt-get install -y python3 python3-pip python3-venv tesseract-ocr tesseract-ocr-eng nginx
```

#### 2. Backend Setup with Systemd
```bash
cd /var/www/marksheet-extractor/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `/etc/systemd/system/marksheet.service`:
```ini
[Unit]
Description=Marksheet Extractor Gunicorn Service
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/marksheet-extractor/backend
Environment="PATH=/var/www/marksheet-extractor/backend/venv/bin"
Environment="FLASK_ENV=production"
Environment="SECRET_KEY=change-me-to-a-secure-key"
Environment="DATABASE_URL=sqlite:////var/www/marksheet-extractor/backend/instance/db.sqlite"
ExecStart=/var/www/marksheet-extractor/backend/venv/bin/gunicorn --workers 2 --bind 127.0.0.1:5000 wsgi:app

[Install]
WantedBy=multi-user.target
```
Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable marksheet
sudo systemctl start marksheet
```

#### 3. Frontend Build & Nginx Configuration
```bash
cd /var/www/marksheet-extractor/frontend
npm install
npm run build
```

Configure Nginx `/etc/nginx/sites-available/marksheet`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /var/www/marksheet-extractor/frontend/dist;
    index index.html;

    client_max_body_size 25M;

    location /api/ {
        proxy_pass http://127.0.0.1:5000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location ~ ^/(upload|uploads|students|health) {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
Enable site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/marksheet /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## 5. Database & Volume Maintenance

### SQLite Backups
If using the default SQLite database:
- Backup file: `/app/instance/db.sqlite` (or `backend/instance/db.sqlite`).
- Backing up:
  ```bash
  docker compose exec backend sqlite3 /app/instance/db.sqlite ".backup '/app/instance/backup_$(date +%F).sqlite'"
  ```

### Switching to PostgreSQL
To scale to a production managed database (e.g. AWS RDS, Supabase, Neon):
1. Install `psycopg2-binary` in `backend/requirements.txt`.
2. Set `DATABASE_URL`:
   ```bash
   DATABASE_URL=postgresql://user:password@host:5432/dbname
   ```
3. Restart the container. Tables are created automatically on launch.

---

## 6. Verification Checklist

- [ ] Healthcheck responds: `curl http://localhost/api/health` returns `{"status":"healthy","database":"connected"}`.
- [ ] Uploading a sample marksheet PDF renders the preview table with roll, name, subjects, and marks.
- [ ] Clicking "Confirm" saves students to the SQLite/PostgreSQL database.
- [ ] Student list table displays all confirmed students.
- [ ] "Export to Excel" downloads a valid `.xlsx` spreadsheet.
- [ ] PDF uploads up to 25MB succeed without Nginx 413 or Gunicorn timeout errors.

