from django.core.exceptions import SuspiciousFileOperation
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.test import TestCase, override_settings

from .models import StoredFile
from .storage import DatabaseStorage

DATABASE_STORAGES = {
    "default": {"BACKEND": "filestore.storage.DatabaseStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}


class DatabaseStorageTests(TestCase):
    def setUp(self):
        self.storage = DatabaseStorage()

    def test_saved_file_can_be_read_back_exactly(self):
        name = self.storage.save("leave_attachments/2027/03/note.pdf", ContentFile(b"%PDF-1.4 hello"))
        self.assertEqual(name, "leave_attachments/2027/03/note.pdf")
        with self.storage.open(name, "rb") as stored:
            self.assertEqual(stored.read(), b"%PDF-1.4 hello")
        self.assertEqual(self.storage.size(name), len(b"%PDF-1.4 hello"))
        self.assertTrue(self.storage.exists(name))

    def test_a_second_file_with_the_same_name_gets_a_different_name(self):
        first = self.storage.save("docs/a.pdf", ContentFile(b"one"))
        second = self.storage.save("docs/a.pdf", ContentFile(b"two"))
        self.assertNotEqual(first, second)
        self.assertEqual(self.storage.open(first).read(), b"one")
        self.assertEqual(self.storage.open(second).read(), b"two")

    def test_missing_file_raises_file_not_found(self):
        with self.assertRaises(FileNotFoundError):
            self.storage.open("docs/missing.pdf")
        with self.assertRaises(FileNotFoundError):
            self.storage.size("docs/missing.pdf")

    def test_delete_removes_the_file(self):
        name = self.storage.save("docs/b.pdf", ContentFile(b"x"))
        self.storage.delete(name)
        self.assertFalse(self.storage.exists(name))
        self.assertEqual(StoredFile.objects.count(), 0)

    def test_unsafe_names_are_refused(self):
        for bad in ("../secret.pdf", "/etc/passwd", "a/../../b.pdf"):
            with self.assertRaises(SuspiciousFileOperation):
                self.storage.exists(bad)

    def test_stored_files_cannot_be_opened_for_writing_or_given_a_public_url(self):
        name = self.storage.save("docs/c.pdf", ContentFile(b"x"))
        with self.assertRaises(ValueError):
            self.storage.open(name, "wb")
        with self.assertRaises(ValueError):
            self.storage.url(name)

    @override_settings(STORAGES=DATABASE_STORAGES)
    def test_it_can_be_switched_on_through_settings(self):
        name = default_storage.save("leave_attachments/2027/03/doc.png", ContentFile(b"\x89PNG data"))
        self.assertTrue(StoredFile.objects.filter(name=name).exists())
        self.assertEqual(default_storage.open(name).read(), b"\x89PNG data")