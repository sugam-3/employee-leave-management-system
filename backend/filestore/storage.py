"""
File storage that keeps uploads in PostgreSQL instead of on disk.

Why: free hosts such as Render wipe the server's disk whenever the service restarts or redeploys, so files
written to media/ would disappear while the database still pointed at them. The database is the one place
that survives. ELMS only stores small leave documents (5 MB maximum), so this is a sensible fit there.
It is switched on with FILE_STORAGE=database; everywhere else the normal disk storage is used.
"""
from django.core.exceptions import SuspiciousFileOperation
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible

from .models import StoredFile


@deconstructible
class DatabaseStorage(Storage):
    def _clean(self, name):
        name = str(name).replace("\\", "/")
        if name.startswith("/") or ".." in name.split("/"):
            raise SuspiciousFileOperation(f"Unsafe file name: {name!r}")
        return name

    def _open(self, name, mode="rb"):
        if any(flag in mode for flag in "wa+x"):
            raise ValueError("Files in the database storage are read-only once saved.")
        content = StoredFile.objects.filter(name=self._clean(name)).values_list("content", flat=True).first()
        if content is None:
            raise FileNotFoundError(name)
        return ContentFile(bytes(content), name=name)

    def _save(self, name, content):
        name = self._clean(name)
        data = b"".join(content.chunks())
        StoredFile.objects.create(name=name, content=data, size=len(data))
        return name

    def exists(self, name):
        return StoredFile.objects.filter(name=self._clean(name)).exists()

    def delete(self, name):
        StoredFile.objects.filter(name=self._clean(name)).delete()

    def size(self, name):
        size = StoredFile.objects.filter(name=self._clean(name)).values_list("size", flat=True).first()
        if size is None:
            raise FileNotFoundError(name)
        return size

    def url(self, name):
        # Documents are private: they are only ever sent by the permission-checked download endpoint.
        raise ValueError("Files in this storage have no public URL.")