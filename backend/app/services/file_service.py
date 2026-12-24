"""Checks uploaded files and reads their text for the AI question generator."""

import io
import logging
import zipfile
from pathlib import PurePath

from docx import Document
from fastapi import HTTPException, UploadFile
from pypdf import PdfReader

from app.core.config import get_settings

logger = logging.getLogger("aptivora")

CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}
MAX_TEXT = 50_000
MAX_UNZIPPED = 60 * 1024 * 1024


def _is_office_file(data: bytes, main_part: str) -> bool:
    """Word and PowerPoint files are zip archives that contain a known main file."""
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            size = sum(item.file_size for item in archive.infolist())
            return main_part in archive.namelist() and size <= MAX_UNZIPPED
    except zipfile.BadZipFile:
        return False


def _content_matches(extension: str, data: bytes) -> bool:
    """Look inside the file. Renaming virus.exe to notes.pdf must not work."""
    if extension == ".pdf":
        return data.startswith(b"%PDF-")
    if extension == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if extension in (".jpg", ".jpeg"):
        return data.startswith(b"\xff\xd8\xff")
    if extension == ".docx":
        return _is_office_file(data, "word/document.xml")
    if extension == ".pptx":
        return _is_office_file(data, "ppt/presentation.xml")
    try:  # .txt and .md
        return "\x00" not in data.decode("utf-8")
    except UnicodeDecodeError:
        return False


def read_upload(file: UploadFile) -> tuple[str, bytes]:
    """Return a safe file name and the bytes, or raise a friendly error."""
    name = PurePath((file.filename or "").replace("\\", "/")).name.replace("\x00", "")
    extension = PurePath(name).suffix.lower()
    if extension not in CONTENT_TYPES:
        raise HTTPException(415, "Unsupported file type. Use PDF, DOCX, PPTX, TXT, MD, PNG or JPG.")

    limit_mb = get_settings().max_upload_mb
    data = file.file.read(limit_mb * 1024 * 1024 + 1)
    if len(data) > limit_mb * 1024 * 1024:
        raise HTTPException(413, f"The file is too large. The limit is {limit_mb} MB.")
    if not data:
        raise HTTPException(400, "The file is empty.")
    if not _content_matches(extension, data):
        raise HTTPException(415, f"This file is not a valid {extension[1:].upper()} file.")
    return name[-255:], data


def extract_text(file_name: str, data: bytes) -> str | None:
    """Best effort: a file we cannot read is still saved, just without text for the AI."""
    extension = PurePath(file_name).suffix.lower()
    try:
        if extension == ".pdf":
            text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages[:40])
        elif extension == ".docx":
            text = "\n".join(paragraph.text for paragraph in Document(io.BytesIO(data)).paragraphs)
        elif extension in (".txt", ".md"):
            text = data.decode("utf-8")
        else:
            return None
    except Exception:
        logger.warning("Could not read text from an uploaded %s file", extension)
        return None
    text = text.replace("\x00", "").strip()
    return text[:MAX_TEXT] or None


def content_type_for(file_name: str) -> str:
    return CONTENT_TYPES.get(PurePath(file_name).suffix.lower(), "application/octet-stream")
