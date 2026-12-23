import shutil
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.test import Client
from django.urls import reverse
from django.utils.translation import override

from dorf import content
from dorf.rooms import ROOMS


def all_paths():
    """Every address of the site."""
    yield from (reverse(name) for name in ("doorstep", "lost", "service_worker", "manifest"))
    for language, _name in settings.LANGUAGES:
        with override(language):
            yield reverse("village")
            yield reverse("about")
            for room in ROOMS:
                yield reverse("room", args=[room.slug])
            for story in content.stories(language):
                yield reverse("story", args=[story.slug])


class Command(BaseCommand):
    help = "Renders the whole village into plain files for GitHub Pages."

    def add_arguments(self, parser):
        parser.add_argument("--output", default=str(settings.BASE_DIR / "_site"))

    def handle(self, *args, **options):
        output = Path(options["output"]).resolve()
        if output == settings.BASE_DIR or output in settings.BASE_DIR.parents:
            raise CommandError("The output folder must not contain the project itself.")
        if output.exists():
            shutil.rmtree(output)
        output.mkdir(parents=True)

        call_command("collectstatic", interactive=False, clear=True, verbosity=0)

        client = Client()
        count = 0
        prefix = settings.BASE_PATH
        for url in all_paths():
            path = url.removeprefix(prefix)
            response = client.get(path)
            if response.status_code != 200:
                raise CommandError(f"{path} answered {response.status_code}")
            target = output / path.lstrip("/")
            if path.endswith("/"):
                target = target / "index.html"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(response.content)
            count += 1

        shutil.copytree(settings.STATIC_ROOT, output / "static")
        (output / ".nojekyll").touch()  # serve the files exactly as they are
        self.stdout.write(self.style.SUCCESS(f"{count} pages written to {output}"))
