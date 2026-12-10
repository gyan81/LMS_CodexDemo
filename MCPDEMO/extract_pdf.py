"""Read one PDF from stdin and write page text as JSON."""

import io
import json
import sys

from pypdf import PdfReader


MAX_BYTES = 5 * 1024 * 1024
MAX_PAGES = 120
MAX_TEXT = 240_000


def extract():
    data = sys.stdin.buffer.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        return {"error": "size"}
    if not data.startswith(b"%PDF-"):
        return {"error": "unreadable"}

    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            return {"error": "encrypted"}
        if len(reader.pages) > MAX_PAGES:
            return {"error": "pages"}

        pages = []
        text_length = 0
        for page in reader.pages:
            text = (page.extract_text(extraction_mode="layout") or "").replace("\x00", "").strip()
            text_length += len(text.encode("utf-8"))
            if text_length > MAX_TEXT:
                return {"error": "text_limit"}
            pages.append(text)
    except Exception:
        return {"error": "unreadable"}

    return {"pages": pages}


if __name__ == "__main__":
    print(json.dumps(extract()))
