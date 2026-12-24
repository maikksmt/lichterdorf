"""Loads the texts of the village: stories, letters and star tales.

They are plain files below ``content/<language>/`` so that anyone can add or
correct one without touching Python.
"""
import hashlib
import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path

ROOT = Path(__file__).parent
VOICES = ("frau", "mann")
# Tales by the Brothers Grimm; every other story was written for the village.
GRIMM = {"sterntaler", "frau-holle", "wichtelmaenner", "stadtmusikanten", "suesser-brei", "goldener-schluessel"}


@dataclass(frozen=True)
class Story:
    slug: str
    title: str
    teaser: str
    paragraphs: tuple[str, ...]

    @property
    def is_fairy_tale(self):
        return self.slug in GRIMM

    @property
    def minutes(self):
        words = sum(len(p.split()) for p in self.paragraphs)
        return max(1, round(words / 170))

    @property
    def fingerprint(self):
        """Changes with every word, so that no recording outlives its text."""
        return hashlib.sha256("\n".join((self.title, *self.paragraphs)).encode()).hexdigest()[:16]


@dataclass(frozen=True)
class Letter:
    sender: str
    paragraphs: tuple[str, ...]
    title: str = ""
    day: str = ""


def _blocks(text):
    return [b.strip().replace("\n", " ") for b in text.strip().split("\n\n") if b.strip()]


@cache
def stories(language):
    """Every story file: title, blank line, teaser, blank line, paragraphs."""
    result = []
    for path in sorted((ROOT / language / "stories").glob("*.txt"), key=lambda p: int(p.stem.split("-")[0])):
        title, teaser, *paragraphs = _blocks(path.read_text("utf-8"))
        slug = path.stem.split("-", 1)[1]  # "1-katze.txt" -> "katze"
        result.append(Story(slug, title, teaser, tuple(paragraphs)))
    return result


@cache
def narration(language):
    """For every story and voice, the second at which each paragraph begins."""
    return json.loads((ROOT / language / "narration.json").read_text("utf-8"))


@cache
def letters(language):
    """letters.txt: letters separated by a line of three dashes, sender last.

    A first line such as "@12-24" keeps a letter for that one day of the year.
    """
    result = []
    for chunk in (ROOT / language / "letters.txt").read_text("utf-8").split("\n---\n"):
        *paragraphs, sender = _blocks(chunk)
        day = paragraphs.pop(0)[1:] if paragraphs[0].startswith("@") else ""
        result.append(Letter(sender, tuple(paragraphs), day=day))
    return result


@cache
def old_post(language):
    """old_post.txt: poems and letters by real people, out of copyright.

    Title after "# ", then stanzas or paragraphs, author last. Line breaks count.
    """
    result = []
    for chunk in (ROOT / language / "old_post.txt").read_text("utf-8").split("\n---\n"):
        title, *paragraphs, author = [b.strip() for b in chunk.strip().split("\n\n") if b.strip()]
        result.append(Letter(author, tuple(paragraphs), title=title.removeprefix("# ")))
    return result


@cache
def constellations(language):
    """Star positions are shared, names and tales come per language."""
    sky = json.loads((ROOT / "sky.json").read_text("utf-8"))
    tales = json.loads((ROOT / language / "stars.json").read_text("utf-8"))
    return [{**figure, **tales[figure["id"]]} for figure in sky]
