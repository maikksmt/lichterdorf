from django.urls import path

from . import views

urlpatterns = [
    path("", views.village, name="village"),
    path("ueber/", views.about, name="about"),
    path("lesestube/<slug:slug>/", views.story, name="story"),
    path("<slug:slug>/", views.room, name="room"),
]
