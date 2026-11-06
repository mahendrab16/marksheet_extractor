import os
import json
import uuid
import logging
from io import BytesIO

from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
from sqlalchemy import text
import openpyxl

try:
    from models import db, Upload, Student, Mark, ParseError
    from parsing_utils import parse_marksheet_pdf
except ImportError:
    from backend.models import db, Upload, Student, Mark, ParseError
    from backend.parsing_utils import parse_marksheet_pdf

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("marksheet_app")

BASE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_UPLOAD_FOLDER = os.path.join(BASE, "uploads")
ALLOWED_EXTENSIONS = {"pdf"}


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def get_entity_by_id(model_cls, entity_id):
    if hasattr(db.session, "get"):
        return db.session.get(model_cls, entity_id)
    return model_cls.query.get(entity_id)


def create_app(test_config=None):
    app = Flask(__name__, instance_relative_config=True)

    # Database Configuration
    raw_db_url = os.environ.get("DATABASE_URL")
    if raw_db_url:
        # Standardize Render / Heroku postgres URLs for SQLAlchemy
        if raw_db_url.startswith("postgres://"):
            raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)
        db_uri = raw_db_url
    else:
        instance_dir = os.path.join(BASE, "instance")
        os.makedirs(instance_dir, exist_ok=True)
        db_uri = f"sqlite:///{os.path.join(instance_dir, 'db.sqlite')}"

    # App Config
    upload_folder = os.environ.get("UPLOAD_FOLDER", DEFAULT_UPLOAD_FOLDER)
    parsed_folder = os.path.join(upload_folder, "parsed")
    os.makedirs(upload_folder, exist_ok=True)
    os.makedirs(parsed_folder, exist_ok=True)

    max_mb = int(os.environ.get("MAX_CONTENT_LENGTH_MB", "25"))
    app.config["SQLALCHEMY_DATABASE_URI"] = db_uri
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["UPLOAD_FOLDER"] = upload_folder
    app.config["PARSED_FOLDER"] = parsed_folder
    app.config["MAX_CONTENT_LENGTH"] = max_mb * 1024 * 1024
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "marksheet-extractor-production-secret-key")

    if test_config:
        app.config.update(test_config)

    # Initialize extensions
    db.init_app(app)

    # CORS Configuration
    cors_origins = os.environ.get("CORS_ORIGINS", "*")
    if cors_origins != "*":
        allowed_origins = [o.strip() for o in cors_origins.split(",") if o.strip()]
    else:
        allowed_origins = "*"
    CORS(app, resources={r"/*": {"origins": allowed_origins}})

    with app.app_context():
        db.create_all()

    # --- Endpoints ---

    def _health_check():
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({
                "status": "healthy",
                "database": "connected",
                "service": "marksheet-extractor-api"
            }), 200
        except Exception as e:
            logger.error(f"Healthcheck failed: {e}")
            return jsonify({
                "status": "unhealthy",
                "database": "disconnected",
                "error": str(e)
            }), 503

    @app.route("/health")
    @app.route("/api/health")
    def health():
        return _health_check()

    def _handle_upload():
        if "file" not in request.files:
            return jsonify({"error": "No file field in request"}), 400

        f = request.files["file"]
        if not f or not f.filename:
            return jsonify({"error": "No file selected"}), 400

        if not allowed_file(f.filename):
            return jsonify({"error": "Invalid file format. Only PDF files are supported."}), 400

        filename = secure_filename(f.filename)
        uid = str(uuid.uuid4())
        stored_name = f"{uid}_{filename}"
        file_path = os.path.join(app.config["UPLOAD_FOLDER"], stored_name)

        try:
            f.save(file_path)
        except Exception as e:
            logger.error(f"Failed to save uploaded file: {e}")
            return jsonify({"error": "Failed to save uploaded file"}), 500

        upl = Upload(filename=filename, file_path=file_path, status="parsed")
        db.session.add(upl)
        db.session.commit()

        # Parse marksheet
        rows, errors = parse_marksheet_pdf(file_path)
        parsed_json_path = os.path.join(app.config["PARSED_FOLDER"], f"{upl.id}.json")

        try:
            with open(parsed_json_path, "w", encoding="utf-8") as fp:
                json.dump({"rows": rows, "errors": errors}, fp, indent=2)
        except Exception as e:
            logger.error(f"Failed to cache parsed data for upload {upl.id}: {e}")

        for err_msg in errors:
            db.session.add(ParseError(upload_id=upl.id, message=str(err_msg)))
        db.session.commit()

        logger.info(f"Upload {upl.id} processed successfully: {len(rows)} rows, {len(errors)} errors")
        return jsonify({
            "upload_id": upl.id,
            "filename": upl.filename,
            "parsed_count": len(rows),
            "errors": errors
        }), 201

    @app.route("/upload", methods=["POST"])
    @app.route("/api/upload", methods=["POST"])
    def upload():
        return _handle_upload()

    def _get_upload_preview(id):
        upl = get_entity_by_id(Upload, id)
        if not upl:
            return jsonify({"error": f"Upload with ID {id} not found"}), 404

        parsed_json = os.path.join(app.config["PARSED_FOLDER"], f"{id}.json")
        parsed = {"rows": [], "errors": []}
        if os.path.exists(parsed_json):
            try:
                with open(parsed_json, "r", encoding="utf-8") as fp:
                    parsed = json.load(fp)
            except Exception as e:
                logger.error(f"Error loading parsed json {parsed_json}: {e}")

        errs = [e.message for e in ParseError.query.filter_by(upload_id=id).all()]

        return jsonify({
            "upload": {
                "id": upl.id,
                "filename": upl.filename,
                "status": upl.status,
                "created_at": upl.created_at.isoformat() if upl.created_at else None
            },
            "parsed_preview": parsed,
            "errors": errs
        }), 200

    @app.route("/uploads/<int:id>", methods=["GET"])
    @app.route("/api/uploads/<int:id>", methods=["GET"])
    def upload_preview(id):
        return _get_upload_preview(id)

    def _confirm_upload(id):
        upl = get_entity_by_id(Upload, id)
        if not upl:
            return jsonify({"error": f"Upload with ID {id} not found"}), 404

        parsed_json = os.path.join(app.config["PARSED_FOLDER"], f"{id}.json")
        if not os.path.exists(parsed_json):
            return jsonify({"error": "Missing parsed data for this upload"}), 400

        try:
            with open(parsed_json, "r", encoding="utf-8") as fp:
                parsed = json.load(fp)
        except Exception as e:
            return jsonify({"error": f"Failed to read parsed data: {e}"}), 500

        rows = parsed.get("rows", [])
        if not rows:
            return jsonify({"error": "No student records found to confirm"}), 400

        created_students = []
        try:
            for r in rows:
                student = Student(
                    roll=str(r.get("roll") or "NA").strip(),
                    name=str(r.get("name") or "Unknown").strip(),
                    upload_id=id
                )
                db.session.add(student)
                db.session.flush()

                subjects = r.get("subjects")
                if not subjects:
                    subjects = ["General"]
                elif isinstance(subjects, str):
                    subjects = [subjects]

                marks = r.get("marks")
                if marks is None:
                    marks = []
                elif isinstance(marks, (int, float, str)):
                    marks = [marks]

                grade = r.get("grade")

                # Normalize pairing of subjects and marks
                for i, sub in enumerate(subjects):
                    mval = None
                    if i < len(marks):
                        try:
                            mval = float(marks[i])
                        except (ValueError, TypeError):
                            mval = None
                    db.session.add(Mark(
                        student_id=student.id,
                        subject=str(sub).strip() or "General",
                        marks=mval,
                        grade=str(grade) if grade else None
                    ))

                created_students.append(student)

            upl.status = "confirmed"
            db.session.commit()
            logger.info(f"Upload {id} confirmed with {len(created_students)} students saved")
            return jsonify({
                "message": f"Successfully saved {len(created_students)} student records",
                "inserted_count": len(created_students)
            }), 201

        except Exception as e:
            db.session.rollback()
            upl.status = "failed"
            upl.note = str(e)
            db.session.commit()
            logger.error(f"Failed to confirm upload {id}: {e}")
            return jsonify({"error": f"Failed to save student records: {str(e)}"}), 500

    @app.route("/uploads/<int:id>/confirm", methods=["POST"])
    @app.route("/api/uploads/<int:id>/confirm", methods=["POST"])
    def confirm(id):
        return _confirm_upload(id)

    def _get_students():
        students = Student.query.order_by(Student.id.desc()).all()
        return jsonify([s.to_dict() for s in students]), 200

    @app.route("/students", methods=["GET"])
    @app.route("/api/students", methods=["GET"])
    def students():
        return _get_students()

    def _export_students():
        students = Student.query.all()
        rows = []
        for s in students:
            if s.marks:
                for m in s.marks:
                    rows.append({
                        "Roll": s.roll,
                        "Name": s.name,
                        "Subject": m.subject,
                        "Marks": m.marks if m.marks is not None else "",
                        "Grade": m.grade or ""
                    })
            else:
                rows.append({
                    "Roll": s.roll,
                    "Name": s.name,
                    "Subject": "",
                    "Marks": "",
                    "Grade": ""
                })

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Students"
        ws.append(["Roll", "Name", "Subject", "Marks", "Grade"])

        for r in rows:
            ws.append([r["Roll"], r["Name"], r["Subject"], r["Marks"], r["Grade"]])

        buf = BytesIO()
        wb.save(buf)
        buf.seek(0)

        return send_file(
            buf,
            download_name="students.xlsx",
            as_attachment=True,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    @app.route("/students/export", methods=["GET"])
    @app.route("/api/students/export", methods=["GET"])
    def export():
        return _export_students()

    # Serve built frontend if CLIENT_DIR exists (single-container/unified deployment)
    client_dir = os.environ.get("CLIENT_DIR", os.path.join(BASE, "..", "frontend", "dist"))
    if os.path.exists(client_dir):
        logger.info(f"Serving frontend static files from: {client_dir}")

        @app.route("/", defaults={"path": ""})
        @app.route("/<path:path>")
        def serve_frontend(path):
            if path and path.startswith("api/"):
                return jsonify({"error": "API route not found"}), 404
            target = os.path.join(client_dir, path)
            if path and os.path.exists(target):
                return send_from_directory(client_dir, path)
            index_path = os.path.join(client_dir, "index.html")
            if os.path.exists(index_path):
                return send_from_directory(client_dir, "index.html")
            return jsonify({"status": "Backend running, frontend index.html not found"}), 200

    return app


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "0").lower() in ("true", "1", "t")
    app = create_app()
    app.run(host="0.0.0.0", port=port, debug=debug)
