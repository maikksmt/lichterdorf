import json
import re
import shutil
import tempfile
from html.parser import HTMLParser
from pathlib import Path

from django.contrib.staticfiles.finders import find
from django.core.management import call_command
from django.test import SimpleTestCase, override_settings
from django.test.utils import override_script_prefix
from django.urls import reverse
from django.utils.translation import override

from . import content
from .management.commands.build_site import all_paths
from .rooms import ROOMS
from .templatetags.village import hill_plots

LANGUAGES = ("de", "en")


class Links(HTMLParser):
    """Collects every address a page refers to."""

    def __init__(self, html):
        super().__init__()
        self.found = set()
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ("href", "src", "data-picture", "data-worker") and value and value.startswith("/"):
                self.found.add(value.split("#")[0])


class PagesTest(SimpleTestCase):
    def test_every_page_answers(self):
        for path in all_paths():
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 200)

    def test_unknown_house_is_not_found(self):
        self.assertEqual(self.client.get("/de/tankstelle/").status_code, 404)
        self.assertEqual(self.client.get("/de/lesestube/nichts/").status_code, 404)

    def test_language_link_leads_to_the_same_room(self):
        page = self.client.get("/de/kaminzimmer/").content.decode()
        self.assertIn('id="language" href="/en/kaminzimmer/"', page)

    def test_language_links_work_in_a_folder(self):
        with override_script_prefix("/lichterdorf/"):
            for here, there in (("de", "en"), ("en", "de")):
                for path in ("", "ueber/", "kaminzimmer/", f"lesestube/{content.stories(here)[0].slug}/"):
                    page = self.client.get(f"/{here}/{path}").content.decode()
                    with self.subTest(here=here, path=path):
                        self.assertIn(f'id="language" href="/lichterdorf/{there}/{path}"', page)

    def test_embedded_json_is_valid_in_both_languages(self):
        for path in all_paths():
            page = self.client.get(path).content.decode()
            for block in re.findall(r'<script[^>]*type="application/json"[^>]*>(.*?)</script>', page, re.S):
                with self.subTest(path=path):
                    json.loads(block)

    def test_every_room_is_translated(self):
        for room in ROOMS:
            with override("en"):
                english = str(room.invitation)
            with override("de"):
                self.assertNotEqual(english, str(room.invitation))


class ContentTest(SimpleTestCase):
    def test_both_languages_have_the_same_texts(self):
        self.assertEqual(*[[s.slug for s in content.stories(l)] for l in LANGUAGES])
        self.assertEqual(*[[len(s.paragraphs) for s in content.stories(l)] for l in LANGUAGES])
        self.assertEqual(*[[letter.day for letter in content.letters(l)] for l in LANGUAGES])

    def test_old_post_names_title_and_author(self):
        for language in LANGUAGES:
            for letter in content.old_post(language):
                self.assertTrue(letter.title and letter.sender and letter.paragraphs)
                self.assertRegex(letter.sender, r"\b1[5-9]\d\d\b")

    def test_constellations_only_join_existing_stars(self):
        for language in LANGUAGES:
            for figure in content.constellations(language):
                used = {star for line in figure["lines"] for star in line}
                self.assertEqual(used, set(range(len(figure["stars"]))), figure["id"])


class NarrationTest(SimpleTestCase):
    """Every story has been recorded with both voices, word for word as printed."""

    def test_recordings_match_the_texts(self):
        for language in LANGUAGES:
            for story in content.stories(language):
                record = content.narration(language)[story.slug]
                with self.subTest(story=story.slug, language=language):
                    self.assertEqual(record["text"], story.fingerprint, "The text has changed: record it again.")
                    for voice in content.VOICES:
                        cues = record["cues"][voice]
                        self.assertEqual(len(cues), len(story.paragraphs) + 1)
                        self.assertEqual(cues, sorted(cues))
                        self.assertTrue(find(f"dorf/voice/{language}/{story.slug}-{voice}.mp3"))


class HillTest(SimpleTestCase):
    """The hill shows exactly as many lights as there are, never more."""

    def test_one_window_per_light(self):
        self.assertEqual([len(hill_plots(n)) for n in (0, 1, 17)], [0, 1, 17])

    def test_no_two_lights_share_a_plot(self):
        plots = hill_plots(240)
        self.assertEqual(len({(p["x"], p["y"]) for p in plots}), len(plots))

    @override_settings(HILL_LIGHTS=3)
    def test_village_draws_the_real_number(self):
        page = self.client.get("/de/").content.decode()
        self.assertEqual(page.count('href="#farmhouse"'), 3)
        self.assertIn("leuchten 3 Fenster", page)

    def test_everyone_can_light_a_light_once_the_service_runs(self):
        with self.settings(LIGHT_SERVICE_URL="https://licht.example"):
            page = self.client.get("/de/").content.decode()
            self.assertIn('data-service="https://licht.example"', page)
            self.assertIn('id="lightup"', page)
            self.assertIn('id="own"', page)
            self.assertIn("Cloudflare", self.client.get("/de/ueber/").content.decode())
        self.assertNotIn("Cloudflare", self.client.get("/de/ueber/").content.decode())

    def test_dark_hill_without_lights(self):
        with self.settings(HILL_LIGHTS=0):
            page = self.client.get("/de/").content.decode()
        self.assertNotIn('href="#farmhouse"', page)


class BuildTest(SimpleTestCase):
    def test_finished_site_has_no_broken_links(self):
        folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, folder)
        output = folder / "site"
        call_command("build_site", output=str(output), verbosity=0)
        for page in output.rglob("*.html"):
            for link in Links(page.read_text("utf-8")).found:
                target = output / link.lstrip("/")
                if link.endswith("/"):
                    target /= "index.html"
                with self.subTest(page=page.relative_to(output), link=link):
                    self.assertTrue(target.is_file())
        self.assertTrue((output / ".nojekyll").exists())
        self.assertIn(reverse("village"), (output / "index.html").read_text("utf-8"))
