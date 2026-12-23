from django import template

from dorf.rooms import ROOMS

register = template.Library()


@register.simple_tag
def neighbour(room):
    """The next house along the street, so every room leads somewhere."""
    return ROOMS[(ROOMS.index(room) + 1) % len(ROOMS)]


# Where farmhouses may stand on the far hill: x, y, scale. Walking through the
# list with a fixed step keeps early lights well apart from each other.
_PLOTS = [
    (round(40 + (i * 0.618034 % 1) * 1520), round(418 + (i * 0.754878 % 1) * 62), 0.7 + (i * 0.41 % 1) * 0.5)
    for i in range(240)
]


@register.simple_tag
def hill_plots(lights):
    return [{"x": x, "y": y, "s": round(s, 2)} for x, y, s in _PLOTS[: max(0, lights)]]
