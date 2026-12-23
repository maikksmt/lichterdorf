from django.conf.urls.i18n import i18n_patterns
from django.urls import include, path

from dorf import views

urlpatterns = [
    path("", views.doorstep, name="doorstep"),
    path("404.html", views.lost, name="lost"),
    path("sw.js", views.service_worker, name="service_worker"),
    path("manifest.webmanifest", views.manifest, name="manifest"),
    *i18n_patterns(path("", include("dorf.urls"))),
]
