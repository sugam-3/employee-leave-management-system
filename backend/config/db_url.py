"""Turns a DATABASE_URL (the single connection string Neon and Render give you) into Django settings."""
from urllib.parse import parse_qs, unquote, urlparse


def database_from_url(url):
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise ValueError("DATABASE_URL must start with postgresql://")
    name = unquote(parsed.path.lstrip("/"))
    if not parsed.hostname or not name:
        raise ValueError("DATABASE_URL must include a host and a database name.")
    config = {
        "NAME": name,
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname,
        "PORT": str(parsed.port or 5432),
    }
    sslmode = parse_qs(parsed.query).get("sslmode", [None])[0]
    if sslmode:
        config["OPTIONS"] = {"sslmode": sslmode}
    return config