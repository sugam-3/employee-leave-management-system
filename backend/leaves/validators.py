import os
import uuid

from rest_framework import serializers

MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024  # 5 MB

# The first bytes of a genuine file of each type
SIGNATURES = {
    ".pdf": (b"%PDF-",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
}


def validate_attachment(file):
    """
    Accept only small PDF/PNG/JPG files whose real content matches their extension,
    and give them a random name so a user-chosen filename is never used on disk.
    """
    extension = os.path.splitext(file.name or "")[1].lower()
    if extension not in SIGNATURES:
        raise serializers.ValidationError("Upload a PDF, PNG or JPG file.")
    if file.size > MAX_ATTACHMENT_BYTES:
        raise serializers.ValidationError("The file is too large. The maximum size is 5 MB.")

    header = file.read(8)
    file.seek(0)
    if not any(header.startswith(signature) for signature in SIGNATURES[extension]):
        raise serializers.ValidationError("The file content does not match its type.")

    file.name = f"{uuid.uuid4().hex}{extension}"
    return file