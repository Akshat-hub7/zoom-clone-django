import json
from collections import Counter
from datetime import timedelta

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import ChatMessage, Meeting, Participant, Signal
from .utils import (
    ensure_default_user,
    generate_meeting_code,
    get_user_display_name,
    normalize_meeting_code,
    parse_json_body,
    serialize_meeting,
    serialize_message,
    serialize_participant,
    serialize_signal,
    serialize_user,
)

User = get_user_model()


def _get_or_auto_login_user(request):
    if request.user.is_authenticated:
        return request.user
    if request.session.get("logged_out"):
        return None
    user = ensure_default_user()
    login(request, user)
    return user


def _remember_session_participant(request, participant_id: int) -> None:
    pids = list(request.session.get("participant_ids", []))
    if participant_id not in pids:
        pids.append(participant_id)
        request.session["participant_ids"] = pids[-20:]


def _owns_participant(request, participant: Participant) -> bool:
    if participant.id in request.session.get("participant_ids", []):
        return True
    if request.user.is_authenticated and participant.user_id == request.user.id:
        return True
    return False


def _participant_counts(meeting_ids: list[int]) -> Counter:
    if not meeting_ids:
        return Counter()
    rows = Participant.objects.filter(
        meeting_id__in=meeting_ids,
        status=Participant.STATUS_JOINED,
    ).values_list("meeting_id", flat=True)
    return Counter(rows)


STALE_PARTICIPANT_SECONDS = 25


def _expire_stale_participants(meeting=None, exclude_pid: int | None = None) -> None:
    now = timezone.now()
    cutoff = now - timedelta(seconds=STALE_PARTICIPANT_SECONDS)
    qs = Participant.objects.filter(
        status=Participant.STATUS_JOINED,
    ).filter(
        Q(last_seen_at__lt=cutoff) | Q(last_seen_at__isnull=True, joined_at__lt=cutoff)
    )
    if meeting is not None:
        qs = qs.filter(meeting=meeting)
    if exclude_pid is not None:
        qs = qs.exclude(id=exclude_pid)
    qs.update(
        status=Participant.STATUS_LEFT,
        left_at=now,
        is_screen_sharing=False,
    )


def _meeting_search_filter(query: str) -> Q:
    q = (query or "").strip()
    if not q:
        return Q()
    digits = "".join(ch for ch in q if ch.isdigit())
    cond = Q(title__icontains=q) | Q(description__icontains=q) | Q(meeting_code__icontains=q)
    if digits:
        cond |= Q(meeting_code__icontains=digits)
    return cond


@require_GET
def health_view(request):
    return JsonResponse({"status": "ok"})


@require_GET
@ensure_csrf_cookie
def csrf_view(request):
    return JsonResponse({"csrfToken": get_token(request)})


@require_GET
def me_view(request):
    user = _get_or_auto_login_user(request)
    if user is None:
        return JsonResponse({"user": None})
    return JsonResponse({"user": serialize_user(user)})


@require_POST
def signup_view(request):
    data, err = parse_json_body(request)
    if err:
        return err

    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    first_name = (data.get("first_name") or "").strip()
    last_name = (data.get("last_name") or "").strip()
    full_name = (data.get("full_name") or "").strip()

    if full_name and not first_name:
        parts = full_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""

    if not username:
        if email and "@" in email:
            username = email.split("@", 1)[0]
        else:
            return JsonResponse({"error": "Username is required."}, status=400)

    if len(password) < 6:
        return JsonResponse(
            {"error": "Password must be at least 6 characters."}, status=400
        )

    if User.objects.filter(username__iexact=username).exists():
        return JsonResponse({"error": "That username is already taken."}, status=400)

    if email and User.objects.filter(email__iexact=email).exists():
        return JsonResponse({"error": "That email is already registered."}, status=400)

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
    )
    request.session.pop("logged_out", None)
    login(request, user)
    return JsonResponse({"user": serialize_user(user)}, status=201)


@require_POST
def login_view(request):
    data, err = parse_json_body(request)
    if err:
        return err

    if data.get("demo") is True:
        user = ensure_default_user()
        request.session.pop("logged_out", None)
        login(request, user)
        return JsonResponse({"user": serialize_user(user)})

    identifier = (data.get("username") or data.get("email") or "").strip()
    password = data.get("password") or ""
    if not identifier or not password:
        return JsonResponse(
            {"error": "Username or email and password are required."}, status=400
        )

    username = identifier
    if "@" in identifier:
        matched = User.objects.filter(email__iexact=identifier).first()
        if matched:
            username = matched.username

    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"error": "Invalid username or password."}, status=401)

    request.session.pop("logged_out", None)
    login(request, user)
    return JsonResponse({"user": serialize_user(user)})


@require_POST
def logout_view(request):
    logout(request)
    request.session["logged_out"] = True
    return JsonResponse({"ok": True})


@require_GET
def upcoming_meetings(request):
    now = timezone.now()
    _expire_stale_participants()
    search_q = _meeting_search_filter(request.GET.get("q", ""))

    upcoming_qs = (
        Meeting.objects.select_related("host")
        .filter(
            is_scheduled=True,
            status=Meeting.STATUS_SCHEDULED,
            scheduled_start__gte=now,
        )
        .filter(search_q)
        .order_by("scheduled_start")
    )
    live_qs = (
        Meeting.objects.select_related("host")
        .filter(status=Meeting.STATUS_LIVE)
        .filter(search_q)
        .order_by("-started_at", "-created_at")
    )

    upcoming_list = list(upcoming_qs)
    live_list = list(live_qs)
    counts = _participant_counts([m.id for m in upcoming_list + live_list])

    return JsonResponse(
        {
            "meetings": [
                serialize_meeting(m, counts.get(m.id, 0)) for m in upcoming_list
            ],
            "live": [serialize_meeting(m, counts.get(m.id, 0)) for m in live_list],
        }
    )


@require_GET
def recent_meetings(request):
    search_q = _meeting_search_filter(request.GET.get("q", ""))
    recent_qs = (
        Meeting.objects.select_related("host")
        .filter(status=Meeting.STATUS_ENDED)
        .filter(search_q)
        .order_by("-ended_at", "-created_at")[:25]
    )
    recent_list = list(recent_qs)
    counts = _participant_counts([m.id for m in recent_list])
    return JsonResponse(
        {
            "meetings": [
                serialize_meeting(m, counts.get(m.id, 0)) for m in recent_list
            ]
        }
    )


@require_POST
def instant_meeting(request):
    user = _get_or_auto_login_user(request)
    if user is None:
        return JsonResponse({"error": "Authentication required."}, status=401)

    data, err = parse_json_body(request)
    if err:
        return err

    first_name = user.first_name.strip() or user.username
    title = (data.get("title") or "").strip() or f"{first_name}'s Meeting"
    now = timezone.now()

    meeting = Meeting.objects.create(
        meeting_code=generate_meeting_code(),
        title=title[:200],
        description=(data.get("description") or "").strip(),
        host=user,
        is_scheduled=False,
        status=Meeting.STATUS_LIVE,
        started_at=now,
    )
    participant = Participant.objects.create(
        meeting=meeting,
        user=user,
        display_name=get_user_display_name(user),
        is_host=True,
        is_muted=bool(data.get("is_muted", False)),
        is_video_off=bool(data.get("is_video_off", False)),
        status=Participant.STATUS_JOINED,
        last_seen_at=now,
    )
    _remember_session_participant(request, participant.id)

    return JsonResponse(
        {
            "meeting": serialize_meeting(meeting, 1),
            "participant": serialize_participant(participant),
        },
        status=201,
    )


@require_POST
def schedule_meeting(request):
    user = _get_or_auto_login_user(request)
    if user is None:
        return JsonResponse({"error": "Authentication required."}, status=401)

    data, err = parse_json_body(request)
    if err:
        return err

    title = (data.get("title") or "").strip()
    if not title:
        return JsonResponse({"error": "Meeting title is required."}, status=400)

    raw_start = (data.get("scheduled_start") or "").strip()
    if not raw_start:
        return JsonResponse({"error": "Scheduled start time is required."}, status=400)

    parsed_start = parse_datetime(raw_start)
    if parsed_start is None:
        return JsonResponse(
            {"error": "Invalid scheduled_start datetime format."}, status=400
        )
    if timezone.is_naive(parsed_start):
        parsed_start = timezone.make_aware(parsed_start, timezone.utc)

    try:
        duration_minutes = int(data.get("duration_minutes", 30))
    except (TypeError, ValueError):
        return JsonResponse(
            {"error": "duration_minutes must be an integer."}, status=400
        )

    if duration_minutes < 5 or duration_minutes > 480:
        return JsonResponse(
            {"error": "Duration must be between 5 and 480 minutes."}, status=400
        )

    meeting = Meeting.objects.create(
        meeting_code=generate_meeting_code(),
        title=title[:200],
        description=(data.get("description") or "").strip(),
        host=user,
        is_scheduled=True,
        scheduled_start=parsed_start,
        duration_minutes=duration_minutes,
        status=Meeting.STATUS_SCHEDULED,
    )

    return JsonResponse(
        {
            "meeting": serialize_meeting(meeting, 0),
            "invite_path": f"/join/{meeting.meeting_code}",
        },
        status=201,
    )


@require_GET
def meeting_detail(request, code):
    normalized = normalize_meeting_code(code)
    if not normalized:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    meeting = Meeting.objects.select_related("host").filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    _expire_stale_participants(meeting=meeting)
    count = Participant.objects.filter(
        meeting=meeting, status=Participant.STATUS_JOINED
    ).count()
    return JsonResponse({"meeting": serialize_meeting(meeting, count)})


@require_POST
def join_meeting(request, code):
    normalized = normalize_meeting_code(code)
    if not normalized:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    meeting = Meeting.objects.select_related("host").filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    if meeting.status == Meeting.STATUS_ENDED:
        return JsonResponse({"error": "This meeting has already ended."}, status=400)

    data, err = parse_json_body(request)
    if err:
        return err

    user = request.user if request.user.is_authenticated else None
    display_name = (data.get("display_name") or "").strip()
    if not display_name and user:
        display_name = get_user_display_name(user)
    if not display_name:
        return JsonResponse({"error": "Display name is required."}, status=400)

    is_host = bool(user and user.id == meeting.host_id)
    now = timezone.now()

    if meeting.status == Meeting.STATUS_SCHEDULED:
        meeting.status = Meeting.STATUS_LIVE
        meeting.started_at = now
        meeting.save(update_fields=["status", "started_at"])

    participant = None
    existing_pid = data.get("participant_id")
    if existing_pid is not None:
        try:
            existing_pid = int(existing_pid)
        except (TypeError, ValueError):
            existing_pid = None

    if existing_pid:
        candidate = Participant.objects.filter(id=existing_pid, meeting=meeting).first()
        if candidate and _owns_participant(request, candidate):
            if candidate.status == Participant.STATUS_REMOVED:
                return JsonResponse(
                    {"error": "You were removed from this meeting by the host."},
                    status=403,
                )
            if candidate.status == Participant.STATUS_JOINED:
                candidate.display_name = display_name[:100]
                candidate.last_seen_at = now
                if "is_muted" in data:
                    candidate.is_muted = bool(data["is_muted"])
                if "is_video_off" in data:
                    candidate.is_video_off = bool(data["is_video_off"])
                candidate.save(
                    update_fields=[
                        "display_name",
                        "last_seen_at",
                        "is_muted",
                        "is_video_off",
                    ]
                )
                participant = candidate

    if participant is None:
        participant = Participant.objects.create(
            meeting=meeting,
            user=user,
            display_name=display_name[:100],
            is_host=is_host,
            is_muted=bool(data.get("is_muted", False)),
            is_video_off=bool(data.get("is_video_off", False)),
            status=Participant.STATUS_JOINED,
            last_seen_at=now,
        )

    _remember_session_participant(request, participant.id)
    count = Participant.objects.filter(
        meeting=meeting, status=Participant.STATUS_JOINED
    ).count()

    return JsonResponse(
        {
            "meeting": serialize_meeting(meeting, count),
            "participant": serialize_participant(participant),
        }
    )


@require_POST
def leave_meeting(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.select_related("host").filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    data, err = parse_json_body(request)
    if err:
        return err

    participant = None
    pid = data.get("participant_id")
    if pid is not None:
        try:
            pid = int(pid)
            candidate = Participant.objects.filter(id=pid, meeting=meeting).first()
            if candidate and _owns_participant(request, candidate):
                participant = candidate
        except (TypeError, ValueError):
            pass

    if participant is None and request.user.is_authenticated:
        participant = (
            Participant.objects.filter(
                meeting=meeting,
                user=request.user,
                status=Participant.STATUS_JOINED,
            )
            .order_by("-id")
            .first()
        )

    now = timezone.now()
    host_ending = False

    if participant is not None:
        if participant.status == Participant.STATUS_JOINED:
            participant.status = Participant.STATUS_LEFT
            participant.left_at = now
            participant.is_screen_sharing = False
            participant.save(update_fields=["status", "left_at", "is_screen_sharing"])
        if participant.is_host:
            host_ending = True
    elif request.user.is_authenticated and request.user.id == meeting.host_id:
        host_ending = True

    if host_ending and meeting.status != Meeting.STATUS_ENDED:
        meeting.status = Meeting.STATUS_ENDED
        meeting.ended_at = now
        meeting.save(update_fields=["status", "ended_at"])
        Participant.objects.filter(
            meeting=meeting, status=Participant.STATUS_JOINED
        ).update(status=Participant.STATUS_LEFT, left_at=now, is_screen_sharing=False)

    count = Participant.objects.filter(
        meeting=meeting, status=Participant.STATUS_JOINED
    ).count()
    return JsonResponse({"ok": True, "meeting": serialize_meeting(meeting, count)})


@require_GET
def meeting_participants(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.select_related("host").filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    now = timezone.now()
    me_payload = None
    active_me_id = None
    pid_raw = request.GET.get("participant_id")
    pid = None
    if pid_raw:
        try:
            pid = int(pid_raw)
            me_obj = Participant.objects.filter(id=pid, meeting=meeting).first()
            if me_obj and _owns_participant(request, me_obj):
                if me_obj.status == Participant.STATUS_JOINED:
                    me_obj.last_seen_at = now
                    me_obj.save(update_fields=["last_seen_at"])
                    active_me_id = me_obj.id
                me_payload = serialize_participant(me_obj)
        except ValueError:
            pid = None

    _expire_stale_participants(meeting=meeting, exclude_pid=active_me_id)

    joined_qs = (
        Participant.objects.filter(meeting=meeting, status=Participant.STATUS_JOINED)
        .order_by("-is_host", "joined_at")
    )
    participants_list = [serialize_participant(p) for p in joined_qs]

    messages_payload = []
    if "after_msg" in request.GET:
        try:
            after_msg = int(request.GET.get("after_msg") or 0)
        except ValueError:
            after_msg = 0
        msgs = ChatMessage.objects.filter(
            meeting=meeting, id__gt=after_msg
        ).order_by("id")[:100]
        messages_payload = [serialize_message(m) for m in msgs]

    signals_payload = []
    if pid and "after_sig" in request.GET and me_payload is not None:
        try:
            after_sig = int(request.GET.get("after_sig") or 0)
        except ValueError:
            after_sig = 0
        sigs = Signal.objects.filter(
            meeting=meeting, recipient_id=pid, id__gt=after_sig
        ).order_by("id")[:100]
        signals_payload = [serialize_signal(s) for s in sigs]

    return JsonResponse(
        {
            "meeting": serialize_meeting(meeting, len(participants_list)),
            "participants": participants_list,
            "me": me_payload,
            "messages": messages_payload,
            "signals": signals_payload,
        }
    )


@require_POST
def update_media_state(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)
    if meeting.status == Meeting.STATUS_ENDED:
        return JsonResponse({"error": "Meeting has ended."}, status=400)

    data, err = parse_json_body(request)
    if err:
        return err

    pid = data.get("participant_id")
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return JsonResponse({"error": "participant_id is required."}, status=400)

    participant = Participant.objects.filter(id=pid, meeting=meeting).first()
    if participant is None or not _owns_participant(request, participant):
        return JsonResponse({"error": "Participant not authorized."}, status=403)
    if participant.status != Participant.STATUS_JOINED:
        return JsonResponse({"error": "You are no longer in this meeting."}, status=403)

    update_fields = []
    for field in ("is_muted", "is_video_off", "is_screen_sharing"):
        if field in data:
            setattr(participant, field, bool(data[field]))
            update_fields.append(field)

    if update_fields:
        participant.save(update_fields=update_fields)

    return JsonResponse({"participant": serialize_participant(participant)})


@require_POST
def send_chat_message(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)
    if meeting.status == Meeting.STATUS_ENDED:
        return JsonResponse({"error": "Meeting has ended."}, status=400)

    data, err = parse_json_body(request)
    if err:
        return err

    content = (data.get("content") or "").strip()
    if not content:
        return JsonResponse({"error": "Message cannot be empty."}, status=400)

    pid = data.get("participant_id")
    participant = None
    if pid is not None:
        try:
            candidate = Participant.objects.filter(id=int(pid), meeting=meeting).first()
            if candidate and _owns_participant(request, candidate):
                participant = candidate
        except (TypeError, ValueError):
            pass

    if participant is None or participant.status != Participant.STATUS_JOINED:
        return JsonResponse({"error": "Must be joined to send chat messages."}, status=403)

    msg = ChatMessage.objects.create(
        meeting=meeting,
        participant=participant,
        sender_name=participant.display_name,
        content=content[:2000],
    )
    return JsonResponse({"message": serialize_message(msg)}, status=201)


@require_POST
def send_signal(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)
    if meeting.status != Meeting.STATUS_LIVE:
        return JsonResponse({"error": "Meeting is not live."}, status=400)

    data, err = parse_json_body(request)
    if err:
        return err

    try:
        sender_id = int(data.get("sender_id"))
        recipient_id = int(data.get("recipient_id"))
    except (TypeError, ValueError):
        return JsonResponse(
            {"error": "sender_id and recipient_id are required."}, status=400
        )

    kind = (data.get("kind") or "").strip()
    if kind not in (
        Signal.KIND_OFFER,
        Signal.KIND_ANSWER,
        Signal.KIND_ICE,
        Signal.KIND_BYE,
    ):
        return JsonResponse({"error": "Invalid signal kind."}, status=400)

    sender = Participant.objects.filter(
        id=sender_id, meeting=meeting, status=Participant.STATUS_JOINED
    ).first()
    if sender is None or not _owns_participant(request, sender):
        return JsonResponse({"error": "Sender not authorized."}, status=403)

    recipient = Participant.objects.filter(
        id=recipient_id, meeting=meeting, status=Participant.STATUS_JOINED
    ).first()
    if recipient is None:
        return JsonResponse({"error": "Recipient not found in meeting."}, status=404)

    raw_payload = data.get("payload")
    payload_str = (
        raw_payload if isinstance(raw_payload, str) else json.dumps(raw_payload or {})
    )

    sig = Signal.objects.create(
        meeting=meeting,
        sender=sender,
        recipient=recipient,
        kind=kind,
        payload=payload_str,
    )
    return JsonResponse({"signal": serialize_signal(sig)}, status=201)


@require_POST
def mute_all(request, code):
    normalized = normalize_meeting_code(code)
    meeting = Meeting.objects.select_related("host").filter(meeting_code=normalized).first()
    if meeting is None:
        return JsonResponse({"error": "Meeting not found."}, status=404)

    if not request.user.is_authenticated or request.user.id != meeting.host_id:
        return JsonResponse(
            {"error": "Only the host can mute all participants."}, status=403
        )

    Participant.objects.filter(
        meeting=meeting,
        status=Participant.STATUS_JOINED,
        is_host=False,
    ).update(is_muted=True)
    return JsonResponse({"ok": True})


@require_POST
def mute_participant(request, participant_id):
    participant = (
        Participant.objects.select_related("meeting")
        .filter(id=participant_id)
        .first()
    )
    if participant is None:
        return JsonResponse({"error": "Participant not found."}, status=404)

    if (
        not request.user.is_authenticated
        or request.user.id != participant.meeting.host_id
    ):
        return JsonResponse(
            {"error": "Only the host can mute participants."}, status=403
        )

    data, err = parse_json_body(request)
    if err:
        return err

    if "is_muted" in data:
        participant.is_muted = bool(data["is_muted"])
    else:
        participant.is_muted = True

    participant.save(update_fields=["is_muted"])
    return JsonResponse({"participant": serialize_participant(participant)})


@require_POST
def remove_participant(request, participant_id):
    participant = (
        Participant.objects.select_related("meeting")
        .filter(id=participant_id)
        .first()
    )
    if participant is None:
        return JsonResponse({"error": "Participant not found."}, status=404)

    if (
        not request.user.is_authenticated
        or request.user.id != participant.meeting.host_id
    ):
        return JsonResponse(
            {"error": "Only the host can remove participants."}, status=403
        )

    if participant.is_host:
        return JsonResponse(
            {"error": "Host cannot be removed from the meeting."}, status=400
        )

    participant.status = Participant.STATUS_REMOVED
    participant.left_at = timezone.now()
    participant.is_screen_sharing = False
    participant.save(update_fields=["status", "left_at", "is_screen_sharing"])
    return JsonResponse({"participant": serialize_participant(participant)})
