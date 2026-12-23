from django import template

from dorf.rooms import ROOMS

register = template.Library()


@register.simple_tag
def neighbour(room):
    """The next house along the street, so every room leads somewhere."""
    return ROOMS[(ROOMS.index(room) + 1) % len(ROOMS)]


# The edge of the far hill, as drawn in scene.svg: three quadratic curves.
_CREST = [((0, 420), (190, 370), (420, 412)), ((420, 412), (650, 454), (890, 398)), ((890, 398), (1190, 346), (1600, 426))]


def _crest(x):
    """Height of the hill's edge at x, so that no farmhouse floats in the sky."""
    for (x0, y0), (x1, y1), (x2, y2) in _CREST:
        if x <= x2:
            a, b, c = x0 - 2 * x1 + x2, 2 * (x1 - x0), x0 - x
            t = (-b + (b * b - 4 * a * c) ** 0.5) / (2 * a)
            return (1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2
    return y2


# Where farmhouses may stand on the far hill: x, y, scale. Walking through the
# list with a fixed step keeps early lights well apart from each other.
_PLOTS = [
    (round(40 + (i * 0.618034 % 1) * 1520), round(418 + (i * 0.754878 % 1) * 62), 0.7 + (i * 0.41 % 1) * 0.5)
    for i in range(240)
]
# These stand free of trees, roofs and text on every screen size, so they come
# first: whoever leaves an early light can find it again, also on a phone.
_CLEAR = [18, 35, 24, 44, 77, 45, 52, 93, 166, 73, 187, 134, 141, 125, 195, 189, 162, 159, 223, 182, 214]
_PLOTS = [(x, y, max(s, 1.05)) for x, y, s in map(_PLOTS.__getitem__, _CLEAR)] + [
    plot for i, plot in enumerate(_PLOTS) if i not in _CLEAR
]


@register.simple_tag
def hill_plots(lights):
    return [{"x": x, "y": max(y, round(_crest(x) + 14)), "s": round(s, 2)} for x, y, s in _PLOTS[: max(0, lights)]]
