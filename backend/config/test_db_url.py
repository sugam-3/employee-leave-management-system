from django.test import SimpleTestCase

from .db_url import database_from_url


class DatabaseUrlTests(SimpleTestCase):
    def test_reads_every_part_of_a_neon_style_url(self):
        config = database_from_url(
            "postgresql://elms_owner:p%40ss%2Fword@ep-quiet-sun-123456.ap-southeast-1.aws.neon.tech/elms?sslmode=require&channel_binding=require"
        )
        self.assertEqual(config["NAME"], "elms")
        self.assertEqual(config["USER"], "elms_owner")
        self.assertEqual(config["PASSWORD"], "p@ss/word")  # special characters are decoded
        self.assertEqual(config["HOST"], "ep-quiet-sun-123456.ap-southeast-1.aws.neon.tech")
        self.assertEqual(config["PORT"], "5432")
        self.assertEqual(config["OPTIONS"], {"sslmode": "require"})

    def test_a_url_without_ssl_or_port_uses_defaults(self):
        config = database_from_url("postgres://u:p@localhost:5433/db")
        self.assertEqual(config["PORT"], "5433")
        self.assertNotIn("OPTIONS", config)

    def test_other_kinds_of_url_are_refused(self):
        for bad in ("mysql://u:p@h/db", "postgresql://u:p@h", "not a url"):
            with self.assertRaises(ValueError):
                database_from_url(bad)