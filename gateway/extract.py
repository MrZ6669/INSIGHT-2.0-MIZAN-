"""Document extraction: TEIF XML, text PDF (pdfplumber) or scan/photo (OpenCV + Tesseract).

Returns RAW fields; the server tokenizes them before anything leaves the gateway.
Errors never raise: an unreadable document comes back with status "unreadable".
"""
from __future__ import annotations

import io
import logging

from gateway import teif
from gateway.parse import detect_kind, parse_text

log = logging.getLogger(__name__)
OCR_MIN_CONFIDENCE = 0.80  # mirrors app/rules/config.json ocr_confidence_min


def sniff_format(data: bytes, filename: str) -> str:
    head = data[:64].lstrip()
    if head.startswith(b"%PDF"):
        return "pdf_text"
    if head.startswith(b"<?xml") or head.startswith(b"<TEIF"):
        return "xml"
    if data[:3] == b"\xff\xd8\xff" or data[:8] == b"\x89PNG\r\n\x1a\n":
        return "photo"
    return "pdf_text" if filename.lower().endswith(".pdf") else "unknown"


def _pdf_text(data: bytes) -> str:
    import pdfplumber
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return "\n".join((p.extract_text() or "") for p in pdf.pages[:10])


def _ocr(data: bytes) -> tuple[str, float]:
    """Deskew + threshold with OpenCV, then Tesseract (fra). Returns (text, mean word confidence 0-1)."""
    import cv2
    import numpy as np

    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise ValueError("not an image")
    # Phone photos and screenshots are often small: Tesseract reads ~30 px letters best, so upscale.
    longest = max(img.shape)
    if longest < 2000:
        f = min(4.0, 2000 / longest)
        img = cv2.resize(img, None, fx=f, fy=f, interpolation=cv2.INTER_CUBIC)
    _, bw = cv2.threshold(img, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    candidates = [bw, img]  # binarised, and plain grayscale (better on coloured templates)
    coords = np.column_stack(np.where(bw < 128))
    if len(coords) > 100:
        angle = cv2.minAreaRect(coords.astype(np.float32))[-1]
        while angle <= -45:  # fold the rectangle angle into (-45, 45]
            angle += 90
        while angle > 45:
            angle -= 90
        if 0.3 < abs(angle) < 15:
            # OpenCV versions disagree on the sign convention: try both and keep the better read.
            h, w = bw.shape
            for a in (angle, -angle):
                m = cv2.getRotationMatrix2D((w / 2, h / 2), a, 1.0)
                candidates.append(cv2.warpAffine(bw, m, (w, h), flags=cv2.INTER_CUBIC, borderValue=255))
    best = max((_tesseract(c) for c in candidates), key=lambda r: r[1])
    return best


def _tesseract(bw) -> tuple[str, float]:  # noqa: ANN001 - numpy array
    import pytesseract
    data_ = pytesseract.image_to_data(bw, lang="fra", config="--psm 6", output_type=pytesseract.Output.DICT)
    confs = [float(c) for c, t in zip(data_["conf"], data_["text"]) if t.strip() and float(c) >= 0]
    text = pytesseract.image_to_string(bw, lang="fra", config="--psm 6")
    return text, (sum(confs) / len(confs) / 100 if confs else 0.0)


def from_transcript(text: str) -> dict:
    """An image the OCR could not read, transcribed by the LOCAL vision model: parsed like OCR text.
    The figures still go through every validation rule on the app side."""
    result = {"source_format": "photo", "kind": "other", "status": "unreadable", "ocr_confidence": None,
              "text": text or "", "fields": None, "reason": None}
    if not (text or "").strip():
        result["reason"] = "image not readable (OCR and local vision model)"
        return result
    kind = detect_kind(text)
    fields = parse_text(text) if kind == "invoice" else None
    result.update(kind=kind, fields=fields)
    if kind == "invoice" and not (fields or {}).get("ttc_m"):
        result["reason"] = "total TTC not found (transcribed by the local vision model)"
    else:
        result.update(status="present", reason="transcribed by the local vision model: check against the image")
    return result


def extract(data: bytes, filename: str) -> dict:
    """Return {source_format, kind, status, ocr_confidence, text, fields}."""
    fmt = sniff_format(data, filename)
    result = {"source_format": fmt, "kind": "other", "status": "unreadable", "ocr_confidence": None,
              "text": "", "fields": None, "reason": None}
    try:
        if fmt == "xml":
            fields = teif.parse(data)
            result.update(text=fields.pop("text"), fields=fields, kind="invoice", status="present")
            if not fields["schema_ok"]:
                result.update(status="invalid", reason="XML not valid against the TEIF-inspired schema")
            return result
        if fmt == "pdf_text":
            text = _pdf_text(data)
            conf = 1.0 if text.strip() else 0.0
            if not text.strip():  # scanned PDF without a text layer
                result["reason"] = "PDF without text layer"
                return result
        elif fmt == "photo":
            text, conf = _ocr(data)
            result["ocr_confidence"] = round(conf, 3)
        else:
            result["reason"] = "unsupported format"
            return result
        kind = detect_kind(text)
        fields = parse_text(text) if kind == "invoice" else None
        result.update(text=text, kind=kind, fields=fields)
        if conf < OCR_MIN_CONFIDENCE:
            result["reason"] = f"OCR confidence {conf:.2f} below {OCR_MIN_CONFIDENCE}"
        elif kind == "invoice" and not fields.get("ttc_m"):
            result["reason"] = "total TTC not found"
        else:
            result["status"] = "present"
    except Exception as exc:  # reliability: unreadable, never a crash
        log.warning("extraction failed: %s", type(exc).__name__)
        result["reason"] = f"extraction failed ({type(exc).__name__})"
    return result
