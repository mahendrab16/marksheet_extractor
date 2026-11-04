# -------------------------------------------------------------
# Stage 1: Build Frontend Assets
# -------------------------------------------------------------
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci || npm install

COPY frontend/ ./
# Relative /api or same-origin default
ENV VITE_API_BASE_URL=""
RUN npm run build

# -------------------------------------------------------------
# Stage 2: Production Python Backend with Embedded Frontend
# -------------------------------------------------------------
FROM python:3.11-slim

# Install system dependencies including Tesseract OCR
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libgl1 \
    libglib2.0-0 \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application source
COPY backend/ ./

# Copy built frontend assets into client directory
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# Ensure instance and uploads directories exist
RUN mkdir -p /app/uploads/parsed /app/instance

# Environment defaults
ENV FLASK_ENV=production
ENV PYTHONUNBUFFERED=1
ENV CLIENT_DIR=/app/frontend/dist
ENV PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# Production WSGI server
CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-5000} --workers 2 --timeout 120 wsgi:app"]

