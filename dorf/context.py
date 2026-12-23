from django.conf import settings
from django.urls import reverse
from django.utils.translation import get_language, override


def _same_page(request, language):
    """This page in another language. Django's translate_url() cannot do it: it
    gives up as soon as the site lives in a folder, as it does on GitHub Pages."""
    match = request.resolver_match
    with override(language):
        if match is None:
            return reverse("village")
        return reverse(match.view_name, args=match.args, kwargs=match.kwargs)


def site(request):
    """Values every page needs: language links, repository link, origin."""
    other = "en" if get_language() == "de" else "de"
    return {
        "other_language": other,
        "other_url": _same_page(request, other),
        "site_origin": settings.SITE_ORIGIN,
        "repository_url": settings.REPOSITORY_URL,
        "hill_lights": settings.HILL_LIGHTS,
        "light_service": settings.LIGHT_SERVICE_URL,
    }
