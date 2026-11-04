import re
import io
import os
import pdfplumber
from PIL import Image
import pytesseract

ROLL_RE = re.compile(r'\b\d{2,12}\b')
MARK_RE = re.compile(r'\b\d{1,3}(?:\.\d+)?\b')

# Configure custom tesseract path if provided in environment
tesseract_cmd = os.environ.get("TESSERACT_CMD")
if tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = tesseract_cmd


def _is_text_rich(text: str):
    return bool(text and len(text.strip()) > 20)


def ocr_page(page):
    try:
        page_image = page.to_image(resolution=300).original
        gray = page_image.convert('L')
        buf = io.BytesIO()
        gray.save(buf, format='PNG')
        buf.seek(0)
        pil_im = Image.open(buf)
        return pytesseract.image_to_string(pil_im)
    except Exception:
        # OCR failed or Tesseract is not installed in the environment
        return ''


def parse_marksheet_pdf(filepath):
    """
    Parses a marksheet PDF file into a list of student records.
    Returns: (rows, errors)
    Each row in rows conforms to:
    {
        'roll': str,
        'name': str,
        'subjects': list[str],
        'marks': list[str or float],
        'grade': str (optional)
    }
    """
    rows = []
    errors = []

    try:
        with pdfplumber.open(filepath) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                # TABLE MODE
                if tables:
                    for table in tables:
                        if len(table) < 2:
                            continue
                        headers = [(h or '').strip().lower() for h in table[0]]
                        for row in table[1:]:
                            record = {
                                'subjects': [],
                                'marks': []
                            }
                            for i, cell in enumerate(row):
                                header = headers[i] if i < len(headers) else ''
                                val = (cell or '').strip()
                                if 'roll' in header:
                                    record['roll'] = val
                                elif 'name' in header:
                                    record['name'] = val
                                elif 'sub' in header:
                                    record['subjects'].append(val)
                                elif 'mark' in header:
                                    record['marks'].append(val)
                                elif 'grade' in header:
                                    record['grade'] = val
                            
                            # Only accept if roll or name was found
                            if record.get('roll') or record.get('name'):
                                record.setdefault('roll', 'NA')
                                record.setdefault('name', 'Unknown')
                                if not record['subjects']:
                                    record['subjects'] = ['General']
                                rows.append(record)
                    continue

                # TEXT MODE
                text = page.extract_text()
                if not _is_text_rich(text):
                    text = ocr_page(page)
                if not text:
                    continue

                for line in text.split('\n'):
                    line = line.strip()
                    if not line:
                        continue
                    tokens = line.split()
                    roll = None
                    name = None
                    marks = None
                    for i, tok in enumerate(tokens):
                        if ROLL_RE.fullmatch(tok):
                            roll = tok
                            if MARK_RE.fullmatch(tokens[-1]):
                                marks = tokens[-1]
                                name = ' '.join(tokens[i+1:-1])
                            else:
                                name = ' '.join(tokens[i+1:])
                            break

                    if roll or name:
                        try:
                            mval = float(marks) if marks is not None else None
                        except Exception:
                            mval = None

                        rows.append({
                            'roll': roll or 'NA',
                            'name': name or 'Unknown',
                            'subjects': ['General'],
                            'marks': [str(mval)] if mval is not None else []
                        })
    except Exception as e:
        errors.append(str(e))

    return rows, errors
