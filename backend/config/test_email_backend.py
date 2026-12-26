import io
import json
import urllib.error
from unittest import mock

from django.core.mail import EmailMultiAlternatives, send_mail
from django.test import SimpleTestCase, override_settings

BACKEND = "config.email_backend.ResendEmailBackend"


class FakeResponse:
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return b'{"id": "abc"}'


@override_settings(EMAIL_BACKEND=BACKEND, RESEND_API_KEY="re_test_key", DEFAULT_FROM_EMAIL="ELMS <no-reply@example.com>")
class ResendEmailBackendTests(SimpleTestCase):
    def test_sends_the_message_to_the_resend_api(self):
        with mock.patch("urllib.request.urlopen", return_value=FakeResponse()) as urlopen:
            sent = send_mail("Reset your password", "Open this link", None, ["eli@example.com"])
        self.assertEqual(sent, 1)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.resend.com/emails")
        self.assertEqual(request.get_header("Authorization"), "Bearer re_test_key")
        self.assertEqual(request.get_header("User-agent"), "elms-backend/1.0")
        body = json.loads(request.data)
        self.assertEqual(body["from"], "ELMS <no-reply@example.com>")
        self.assertEqual(body["to"], ["eli@example.com"])
        self.assertEqual(body["subject"], "Reset your password")
        self.assertEqual(body["text"], "Open this link")

    def test_includes_an_html_version_when_there_is_one(self):
        message = EmailMultiAlternatives("Hi", "plain", "ELMS <no-reply@example.com>", ["a@example.com"])
        message.attach_alternative("<p>html</p>", "text/html")
        with mock.patch("urllib.request.urlopen", return_value=FakeResponse()) as urlopen:
            message.send()
        self.assertEqual(json.loads(urlopen.call_args.args[0].data)["html"], "<p>html</p>")

    def test_an_api_error_is_raised_by_default_and_hidden_when_fail_silently(self):
        error = urllib.error.HTTPError("https://api.resend.com/emails", 403, "Forbidden", {}, io.BytesIO(b'{"message":"bad"}'))
        with mock.patch("urllib.request.urlopen", side_effect=error):
            with self.assertRaises(RuntimeError):
                send_mail("Hi", "x", None, ["a@example.com"])
            self.assertEqual(send_mail("Hi", "x", None, ["a@example.com"], fail_silently=True), 0)

    @override_settings(RESEND_API_KEY="")
    def test_a_missing_api_key_is_reported(self):
        with self.assertRaises(ValueError):
            send_mail("Hi", "x", None, ["a@example.com"])