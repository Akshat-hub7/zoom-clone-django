"""Django settings for the Zoom Clone backend."""
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent.parent

try:
    from dotenv import load_dotenv

    for env_candidate in (BASE_DIR / ".env", BASE_DIR.parent / ".env"):
        if env_candidate.exists():
            load_dotenv(env_candidate, override=False)
except ImportError:
    pass


def _env_bool(key: str, default: bool = False) -> bool:
    val = os.environ.get(key)
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


def _env_list(key: str, default: list[str]) -> list[str]:
    val = os.environ.get(key, "").strip()
    if not val:
        return default
    return [item.strip().rstrip("/") for item in val.split(",") if item.strip()]


def _normalize_host(raw: str) -> str:
    item = raw.strip()
    if "://" in item:
        parsed = urlparse(item)
        return parsed.hostname or item
    return item.split("/")[0].split(":")[0]


def _normalize_origin(raw: str) -> str:
    item = raw.strip().rstrip("/")
    if not item:
        return ""
    if "://" not in item:
        return f"https://{item}"
    return item


SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY",
    "django-insecure-zoom-clone-local-dev-key-replace-in-production",
)

DEBUG = _env_bool("DJANGO_DEBUG", default=True)

ALLOWED_HOSTS = [
    _normalize_host(h)
    for h in _env_list(
        "ALLOWED_HOSTS",
        ["localhost", "127.0.0.1", ".onrender.com"] + (["*"] if DEBUG else []),
    )
    if _normalize_host(h)
]

render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
if render_host and render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(render_host)

CSRF_TRUSTED_ORIGINS = [
    _normalize_origin(o)
    for o in _env_list(
        "CSRF_TRUSTED_ORIGINS",
        [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ],
    )
    if _normalize_origin(o)
]

# When proxied through Netlify Next.js rewrites, X-Forwarded-Host carries the
# frontend domain (e.g. *.netlify.app), so allow trusted origin hosts too.
for origin in CSRF_TRUSTED_ORIGINS:
    origin_host = _normalize_host(origin)
    if origin_host and origin_host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(origin_host)

if os.environ.get("RENDER") and ".netlify.app" not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(".netlify.app")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "meetings",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
APPEND_SLASH = False

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

TURSO_DB_URL = (
    os.environ.get("TURSO_DB_URL") or os.environ.get("TURSO_DATABASE_URL") or ""
).strip()
TURSO_AUTH_TOKEN = os.environ.get("TURSO_AUTH_TOKEN", "").strip()

IS_TEST = "test" in sys.argv

if TURSO_DB_URL and not IS_TEST:
    DATABASES = {
        "default": {
            "ENGINE": "django_libsql",
            "NAME": TURSO_DB_URL,
            "AUTH_TOKEN": TURSO_AUTH_TOKEN,
            "OPTIONS": {"timeout": 30},
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": str(BASE_DIR / "db.sqlite3"),
        }
    }

AUTH_PASSWORD_VALIDATORS = []

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Proxy / HTTPS cookie settings for Render + Netlify rewrite setup
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False
SESSION_COOKIE_AGE = 60 * 60 * 24 * 7  # 7 days
