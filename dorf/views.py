from dataclasses import asdict

from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import render
from django.templatetags.static import static
from django.urls import reverse
from django.utils.translation import get_language, gettext as _, override

from . import content
from .rooms import ROOMS, ROOMS_BY_SLUG


def doorstep(request):
    """The bare address: sends visitors to their language."""
    return render(request, "dorf/doorstep.html")


def lost(request):
    """GitHub Pages shows /404.html for every unknown address."""
    with override("de"):
        return render(request, "dorf/lost.html")


# Where each house stands: x, y, scale, chimney position, in front of the tree?
STREET = {
    "sternwarte": (142, 520, "1.0", "", False),
    "lesestube": (545, 560, "1.02", "44 -206", False),
    "poststube": (1096, 526, "1.0", "", False),
    "kaminzimmer": (1408, 544, "1.02", "57 -188", False),
    "backstube": (335, 758, "1.12", "-52 -212", True),
    "katzenhaus": (980, 764, "1.08", "-36 -164", True),
    "spieluhr": (1236, 754, "1.1", "", True),
    "puzzlezimmer": (1446, 784, "1.05", "-40 -186", True),
}
# On upright phones the street is swiped sideways. Each window's width (400 units)
# holds two whole houses: one further up, one in front.
STREET_PHONE = {
    "sternwarte": (108, 640, "0.84"), "puzzlezimmer": (294, 812, "0.9"),
    "lesestube": (506, 640, "0.88"), "katzenhaus": (696, 812, "0.92"),
    "poststube": (1092, 630, "0.92"), "backstube": (908, 812, "0.88"),
    "kaminzimmer": (1474, 632, "0.86"), "spieluhr": (1308, 812, "0.9"),
}
BAUBLES = [(-14, -206), (16, -190), (-4, -168), (-30, -150), (30, -146), (2, -128), (-44, -98),
           (22, -104), (48, -84), (-16, -86), (-56, -52), (-26, -46), (8, -56), (38, -40), (60, -36)]


def _houses(in_front):
    for room in ROOMS:
        x, y, scale, chimney, front = STREET[room.slug]
        if front == in_front:
            phone = "translate({}px,{}px) scale({})".format(*STREET_PHONE[room.slug])
            width = 2 * round(len(str(room.name)) * 5.2 + 12)  # even, so half stays whole
            yield {"room": room, "x": x, "y": y, "scale": scale, "chimney": chimney, "phone": phone,
                   "width": width, "half": width // 2}


def village(request):
    context = {
        "rooms": ROOMS,
        "houses_back": _houses(False),
        "houses_front": _houses(True),
        "baubles": BAUBLES,
    }
    return render(request, "dorf/village.html", context)


def about(request):
    return render(request, "dorf/about.html")


def room(request, slug):
    try:
        current = ROOMS_BY_SLUG[slug]
    except KeyError:
        raise Http404(slug)
    language = get_language()
    context = {"room": current, "rooms": ROOMS, "data": {}}
    if slug == "lesestube":
        context["stories"] = content.stories(language)
    elif slug == "poststube":
        context["data"] = {
            "village": [asdict(letter) for letter in content.letters(language)],
            "old": [asdict(letter) for letter in content.old_post(language)],
        }
    elif slug == "sternwarte":
        context["data"] = content.constellations(language)
    return render(request, f"dorf/rooms/{slug}.html", context)


def story(request, slug):
    language = get_language()
    shelf = content.stories(language)
    for index, item in enumerate(shelf):
        if item.slug == slug:
            context = {
                "story": item,
                "next_story": shelf[(index + 1) % len(shelf)],
                "room": ROOMS_BY_SLUG["lesestube"],
                "narration": {
                    "cues": content.narration(language)[slug]["cues"],
                    "files": {
                        voice: static(f"dorf/voice/{language}/{slug}-{voice}.mp3") for voice in content.VOICES
                    },
                },
            }
            return render(request, "dorf/rooms/story.html", context)
    raise Http404(slug)


def service_worker(request):
    return HttpResponse(
        render(request, "dorf/sw.js").content, content_type="text/javascript"
    )


def manifest(request):
    with override("de"):
        return JsonResponse(
            {
                "name": "Lichterdorf",
                "short_name": "Lichterdorf",
                "description": _("Ein verschneites Dorf für stille Abende."),
                "start_url": reverse("doorstep"),
                "scope": reverse("doorstep"),
                "display": "standalone",
                "background_color": "#1d2b4a",
                "theme_color": "#1d2b4a",
                "icons": [
                    {"src": static("dorf/img/icon.svg"), "sizes": "any", "type": "image/svg+xml"},
                    {"src": static("dorf/img/icon-512.png"), "sizes": "512x512", "type": "image/png"},
                ],
            },
            content_type="application/manifest+json",
        )
