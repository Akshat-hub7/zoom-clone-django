from django.urls import re_path
from . import views

urlpatterns = [
    re_path(r"^health/?$", views.health_view, name="health"),
    re_path(r"^csrf/?$", views.csrf_view, name="csrf"),
    re_path(r"^me/?$", views.me_view, name="me"),
    re_path(r"^auth/signup/?$", views.signup_view, name="auth-signup"),
    re_path(r"^auth/login/?$", views.login_view, name="auth-login"),
    re_path(r"^auth/logout/?$", views.logout_view, name="auth-logout"),
    re_path(r"^meetings/upcoming/?$", views.upcoming_meetings, name="meetings-upcoming"),
    re_path(r"^meetings/recent/?$", views.recent_meetings, name="meetings-recent"),
    re_path(r"^meetings/instant/?$", views.instant_meeting, name="meetings-instant"),
    re_path(r"^meetings/schedule/?$", views.schedule_meeting, name="meetings-schedule"),
    re_path(r"^meetings/(?P<code>[^/]+)/join/?$", views.join_meeting, name="meeting-join"),
    re_path(r"^meetings/(?P<code>[^/]+)/leave/?$", views.leave_meeting, name="meeting-leave"),
    re_path(
        r"^meetings/(?P<code>[^/]+)/participants/?$",
        views.meeting_participants,
        name="meeting-participants",
    ),
    re_path(
        r"^meetings/(?P<code>[^/]+)/media/?$",
        views.update_media_state,
        name="meeting-media",
    ),
    re_path(
        r"^meetings/(?P<code>[^/]+)/chat/?$",
        views.send_chat_message,
        name="meeting-chat",
    ),
    re_path(
        r"^meetings/(?P<code>[^/]+)/signal/?$",
        views.send_signal,
        name="meeting-signal",
    ),
    re_path(
        r"^meetings/(?P<code>[^/]+)/mute-all/?$",
        views.mute_all,
        name="meeting-mute-all",
    ),
    re_path(r"^meetings/(?P<code>[^/]+)/?$", views.meeting_detail, name="meeting-detail"),
    re_path(
        r"^participants/(?P<participant_id>\d+)/mute/?$",
        views.mute_participant,
        name="participant-mute",
    ),
    re_path(
        r"^participants/(?P<participant_id>\d+)/remove/?$",
        views.remove_participant,
        name="participant-remove",
    ),
]
