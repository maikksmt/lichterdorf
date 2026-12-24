from itertools import pairwise

from django import template

from dorf.hill import PLOTS
from dorf.rooms import ROOMS

register = template.Library()


@register.simple_tag
def neighbour(room):
    """The next house along the street, so every room leads somewhere."""
    return ROOMS[(ROOMS.index(room) + 1) % len(ROOMS)]


# The edge of the far hill. Between the middles of these points runs one smooth
# curve, wide enough for very wide windows. The village stands at x = 0 to 1600.
_CREST = [(-1900, 350), (-1500, 300), (-1100, 390), (-700, 320), (-300, 395), (100, 335), (480, 385), (820, 250),
          (1200, 330), (1560, 350), (1950, 295), (2300, 390), (2700, 310), (3100, 380), (3500, 340)]


@register.simple_tag
def hill_path():
    middles = [((a + c) / 2, (b + d) / 2) for (a, b), (c, d) in pairwise(_CREST)]
    curve = " ".join(f"Q{x} {y} {mx:g} {my:g}" for (x, y), (mx, my) in zip(_CREST[1:], middles[1:]))
    return f"M{middles[0][0]:g} {middles[0][1]:g}{curve}V620H{middles[0][0]:g}z"


# This farmhouse beside the observatory stays dark until the visitor lights it.
_OWN = {"x": 229, "y": 440, "s": 1.2}


@register.simple_tag
def hill_plots(lights=len(PLOTS)):
    return [{"x": x, "y": y, "s": s} for x, y, s in PLOTS[: max(0, lights)]]


@register.simple_tag
def own_plot():
    return _OWN
