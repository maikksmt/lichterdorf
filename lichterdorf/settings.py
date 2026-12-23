"""
Settings for Lichterdorf.

The site has no database, no sessions and no users. Django renders every page
once (`manage.py build_site`) and GitHub Pages serves the resulting files.
"""
import os
from pathlib import Path

from django.core.management.utils import get_random_secret_key

BASE_DIR = Path(__file__).resolve().parent.parent

# Nothing is signed or encrypted, so a throwaway key per process is enough.
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or get_random_secret_key()
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]", "testserver"]

# On GitHub Pages a project site lives below /<repository>/.
BASE_PATH = os.environ.get("SITE_BASE_PATH", "").rstrip("/")
if BASE_PATH:
    FORCE_SCRIPT_NAME = BASE_PATH

# Absolute origin, only needed for link previews (og:image and friends).
SITE_ORIGIN = os.environ.get("SITE_ORIGIN", "").rstrip("/")
REPOSITORY_URL = os.environ.get("REPOSITORY_URL", "")

# Every GitHub star of the repository is one lit window on the hill. The deploy
# workflow passes the real number; it is never made up or rounded.
HILL_LIGHTS = int(os.environ.get("HILL_LIGHTS") or 0)

# Address of the light service (see lichtdienst/). Without it, only GitHub stars
# light a window on the hill.
LIGHT_SERVICE_URL = os.environ.get("LIGHT_SERVICE_URL", "").strip().rstrip("/")

INSTALLED_APPS = ["django.contrib.staticfiles", "dorf"]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "lichterdorf.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.template.context_processors.i18n",
                "dorf.context.site",
            ],
        },
    },
]

DATABASES = {}

LANGUAGE_CODE = "de"
LANGUAGES = [("de", "Deutsch"), ("en", "English")]
LOCALE_PATHS = [BASE_DIR / "dorf" / "locale"]
USE_I18N = True
USE_TZ = True
TIME_ZONE = "Europe/Berlin"

STATIC_URL = f"{BASE_PATH}/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
if not DEBUG:
    # The finished site carries a fingerprint in every file name. GitHub Pages
    # lets browsers keep files for a while; this way old and new never mix.
    STORAGES = {"staticfiles": {"BACKEND": "dorf.storage.FingerprintStorage"}}
