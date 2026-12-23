from django.conf import settings
from django.urls import translate_url
from django.utils.translation import get_language


def site(request):
    """Values every page needs: language links, repository link, origin."""
    other = "en" if get_language() == "de" else "de"
    return {
        "other_language": other,
        "other_url": translate_url(request.get_full_path(), other),
        "site_origin": settings.SITE_ORIGIN,
        "repository_url": settings.REPOSITORY_URL,
        "hill_lights": settings.HILL_LIGHTS,
    }
