from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Upload(db.Model):
    __tablename__ = 'uploads'
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(256), nullable=False)
    file_path = db.Column(db.String(1024))
    created_at = db.Column(db.DateTime, server_default=db.func.now())
    status = db.Column(db.String(32), default='parsed')
    note = db.Column(db.String(512))

    errors = db.relationship('ParseError', backref='upload', cascade='all, delete-orphan')
    students = db.relationship('Student', backref='upload', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'filename': self.filename,
            'status': self.status,
            'note': self.note,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class Student(db.Model):
    __tablename__ = 'students'
    id = db.Column(db.Integer, primary_key=True)
    roll = db.Column(db.String(64), index=True, nullable=False)
    name = db.Column(db.String(256), nullable=False)
    exam = db.Column(db.String(128))
    year = db.Column(db.Integer)
    upload_id = db.Column(db.Integer, db.ForeignKey('uploads.id', ondelete='CASCADE'), nullable=True)

    marks = db.relationship('Mark', backref='student', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'roll': self.roll,
            'name': self.name,
            'exam': self.exam,
            'year': self.year,
            'upload_id': self.upload_id,
            'marks': [m.to_dict() for m in self.marks]
        }


class Mark(db.Model):
    __tablename__ = 'marks'
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('students.id', ondelete='CASCADE'), nullable=False)
    subject = db.Column(db.String(128), nullable=False)
    marks = db.Column(db.Float)
    max_marks = db.Column(db.Float)
    grade = db.Column(db.String(32))

    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'subject': self.subject,
            'marks': self.marks,
            'max_marks': self.max_marks,
            'grade': self.grade
        }


class ParseError(db.Model):
    __tablename__ = 'parse_errors'
    id = db.Column(db.Integer, primary_key=True)
    upload_id = db.Column(db.Integer, db.ForeignKey('uploads.id', ondelete='CASCADE'), nullable=True)
    message = db.Column(db.String(1024))
    created_at = db.Column(db.DateTime, server_default=db.func.now())

    def to_dict(self):
        return {
            'id': self.id,
            'upload_id': self.upload_id,
            'message': self.message,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
