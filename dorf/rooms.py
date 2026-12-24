"""The houses of the village."""
from dataclasses import dataclass, field

from django.utils.translation import gettext_lazy as _


@dataclass(frozen=True)
class Room:
    slug: str
    name: str
    resident: str
    invitation: str
    # Sentences the room's script says; handed over as JSON.
    texts: dict = field(default_factory=dict)


ROOMS = [
    Room(
        "sternwarte",
        _("Sternwarte"),
        _("Bei Ilse, die nachts wach ist"),
        _("Verbinde Sterne zu Bildern und zeichne dein eigenes an den Himmel."),
        {
            "start": _("Tippe zwei Sterne nacheinander an, um sie zu verbinden."),
            "nope": _("Hier verläuft keine Linie. Der Himmel hat Geduld."),
            "left": _("Noch {n} Linien."),
            "last": _("Noch eine Linie."),
            "done": _("Da ist es ja."),
            "own": _("Dieser Himmel gehört dir. Verbinde Sterne, oder tippe ins Dunkle und setz einen neuen."),
            "full": _("Mehr Sterne passen gerade nicht an den Himmel."),
            "saved": _("„{name}“ steht jetzt über dem Dorf."),
            "need": _("Verbinde erst ein paar Sterne."),
            "unnamed": _("Ohne Namen"),
            "star": _("Stern {n}"),
        },
    ),
    Room(
        "lesestube",
        _("Lesestube"),
        _("Bei Frau Amsel und ihren Büchern"),
        _("Kurze Geschichten für den Ohrensessel, auch zum Vorlesenlassen."),
        {
            "read": _("Vorlesen"),
            "stop": _("Anhalten"),
            "resume": _("Weiter vorlesen"),
            "unheard": _("Die Aufnahme lässt sich gerade nicht laden. Bist du mit dem Internet verbunden?"),
        },
    ),
    Room(
        "katzenhaus",
        _("Katzenhaus"),
        _("Bei der Katze, der das Haus gehört"),
        _("Kraule sie, bis sie schnurrt. Mehr verlangt hier niemand."),
        {
            "hello": _("Sie hat dich bemerkt und tut so, als wäre nichts."),
            "named": _("{name} hat dich bemerkt und tut so, als wäre nichts."),
            "like": _("Ein Ohr dreht sich zu dir."),
            "purr": _("Sie schnurrt."),
            "bliss": _("Ein langsames Blinzeln. Das heißt: Ich mag dich."),
            "belly": _("Eine Pfote legt sich auf deine Hand. Der Bauch ist privat."),
            "asleep": _("Sie ist eingeschlafen. Du darfst trotzdem bleiben."),
            "yarn": _("Das Wollknäuel hat angefangen."),
            "newname": _("{name}. Sie überlegt kurz. Sie ist einverstanden."),
        },
    ),
    Room(
        "kaminzimmer",
        _("Kaminzimmer"),
        _("Bei Jonte, der immer Holz hat"),
        _("Leg ein Scheit nach und misch dir die Geräusche des Abends."),
        {
            "low": _("Die Glut wird leise. Ein Scheit wäre schön."),
            "good": _("Das Feuer brennt ruhig."),
            "high": _("Jetzt wird es richtig warm."),
            "full": _("Mehr passt gerade nicht hinein."),
        },
    ),
    Room(
        "backstube",
        _("Backstube"),
        _("Bei Bruno, der zu viel Teig macht"),
        _("Verziere Plätzchen mit Zuckerguss, Streuseln und Perlen."),
        {
            "tray": _("Aufs Blech gelegt. Bruno nickt anerkennend."),
            "full": _("Das Blech war voll. Bruno hat das älteste gegessen."),
            "empty": _("Dein Blech ist noch leer."),
            "cookie": _("Plätzchen {n}"),
        },
    ),
    Room(
        "spieluhr",
        _("Spieluhrwerkstatt"),
        _("Bei Tilda, die alles repariert"),
        _("Stanze eine Melodie in den Papierstreifen und dreh die Kurbel."),
        {
            "play": _("Kurbel drehen"),
            "stop": _("Anhalten"),
            "resume": _("Weiter vorlesen"),
            "unheard": _("Die Aufnahme lässt sich gerade nicht laden. Bist du mit dem Internet verbunden?"),
            "copied": _("Der Link zu deiner Melodie ist kopiert."),
            "link": _("Dein Link:"),
            "blank": _("Ein leerer Streifen. Tippe hinein, wo es klingen soll."),
        },
    ),
    Room(
        "puzzlezimmer",
        _("Puzzlezimmer"),
        _("Bei den Zwillingen Mats und Mina"),
        _("Setz ein Winterbild zusammen, mit so vielen Teilen, wie du magst."),
        {
            "start": _("Zieh die Teile an ihren Platz. Sie rasten von selbst ein."),
            "left": _("Noch {n} Teile."),
            "last": _("Noch ein Teil. Lass dir Zeit damit."),
            "done": _("Fertig. Mats und Mina klatschen leise."),
        },
    ),
    Room(
        "poststube",
        _("Poststube"),
        _("Bei Herrn Pfennig, der nie eilt"),
        _("Lies Post aus dem Dorf, verschick eine Karte oder schreib dir etwas von der Seele."),
        {
            "burned": _("Verbrannt. Es ist jetzt nur noch Wärme."),
            "flown": _("Weg ist er. Der Wind kennt die Adresse."),
            "kept": _("Liegt in deiner Schublade, nur auf diesem Gerät."),
            "blank": _("Der Bogen ist noch leer. Ein Wort genügt."),
            "drawer": _("Die Schublade ist leer."),
            # Greetings for the postcard, separated by "|".
            "wishes": _("Ich denke an dich.|Frohe Weihnachten! Hier brennt ein Licht für dich.|Schön, dass es dich gibt.|Hab einen gemütlichen Abend.|Viele Grüße aus dem Schnee!|Dicke Socken, warmer Tee und ein Gruß von mir.|Lange nichts gehört. Wie geht es dir?|Komm gut ins neue Jahr!"),
            "remove": _("Herausnehmen"),
        },
    ),
]

ROOMS_BY_SLUG = {room.slug: room for room in ROOMS}
