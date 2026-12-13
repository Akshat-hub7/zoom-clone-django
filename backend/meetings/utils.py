import json
import random
import re
from typing import Any

from django.contrib.auth import get_user_model
from django.http import JsonResponse

from .models import ChatMessage, Meeting, Participant, Signal

User = get_user_model()

DEFAULT_USERNAME = "alex.morgan"
DEFAULT_EMAIL = "alex.morgan@zoomclone.local"
DEFAULT_FIRST_NAME = "Alex"
DEFAULT_LAST_NAME = "Morgan"


def format_meeting_code(code: str) -> str:
    digits = re.sub(r"\D", "", code or "")
    if len(digits) == 10:
        return f"{digits[:3]} {digits[3:6]} {digits[6:]}"
    return code


def normalize_meeting_code(raw: str) -> str:
    """Extract a 10-digit meeting code from raw input or an invite URL."""
    if not raw:
        return ""
    text = str(raw).strip()
    match = re.search(r"(\d[\d\s-]{8,14}\d)", text)
    if match:
        digits = re.sub(r"\D", "", match.group(1))
        if len(digits) == 10:
            return digits
    digits = re.sub(r"\D", "", text)
    return digits if len(digits) == 10 else ""


def generate_meeting_code() -> str:
    """Generate a unique 10-digit meeting code."""
    for _ in range(25):
        code = str(random.randint(1000000000, 9999999999))
        if not Meeting.objects.filter(meeting_code=code).exists():
            return code
    raise RuntimeError("Failed to generate unique meeting code")


def parse_json_body(request) -> tuple[dict[str, Any] | None, JsonResponse | None]:
    if not request.body:
        return {}, None
    try:
        data = json.loads(request.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse({"error": "Invalid JSON body."}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "JSON payload must be an object."}, status=400)
    return data, None


def get_user_display_name(user) -> str:
    if not user or not user.is_authenticated:
        return "Guest"
    full = f"{user.first_name} {user.last_name}".strip()
    return full or user.username


def get_initials(name: str) -> str:
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def ensure_default_user():
    user, created = User.objects.get_or_create(
        username=DEFAULT_USERNAME,
        defaults={
            "email": DEFAULT_EMAIL,
            "first_name": DEFAULT_FIRST_NAME,
            "last_name": DEFAULT_LAST_NAME,
        },
    )
    if created:
        user.set_password("zoomdemo123")
        user.save()
    return user


def serialize_user(user) -> dict[str, Any]:
    display_name = get_user_display_name(user)
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "display_name": display_name,
        "initials": get_initials(display_name),
    }


def serialize_meeting(
    meeting: Meeting, participant_count: int | None = None
) -> dict[str, Any]:
    host_name = get_user_display_name(meeting.host) if meeting.host_id else "Host"
    return {
        "id": meeting.id,
        "meeting_code": meeting.meeting_code,
        "formatted_code": format_meeting_code(meeting.meeting_code),
        "title": meeting.title,
        "description": meeting.description,
        "host_id": meeting.host_id,
        "host_name": host_name,
        "is_scheduled": meeting.is_scheduled,
        "scheduled_start": (
            meeting.scheduled_start.isoformat() if meeting.scheduled_start else None
        ),
        "duration_minutes": meeting.duration_minutes,
        "status": meeting.status,
        "created_at": meeting.created_at.isoformat() if meeting.created_at else None,
        "started_at": meeting.started_at.isoformat() if meeting.started_at else None,
        "ended_at": meeting.ended_at.isoformat() if meeting.ended_at else None,
        "participant_count": participant_count if participant_count is not None else 0,
    }


def serialize_participant(participant: Participant) -> dict[str, Any]:
    return {
        "id": participant.id,
        "meeting_id": participant.meeting_id,
        "user_id": participant.user_id,
        "display_name": participant.display_name,
        "initials": get_initials(participant.display_name),
        "is_host": participant.is_host,
        "is_muted": participant.is_muted,
        "is_video_off": participant.is_video_off,
        "is_screen_sharing": participant.is_screen_sharing,
        "status": participant.status,
        "joined_at": participant.joined_at.isoformat() if participant.joined_at else None,
        "left_at": participant.left_at.isoformat() if participant.left_at else None,
    }


def serialize_message(message: ChatMessage) -> dict[str, Any]:
    return {
        "id": message.id,
        "meeting_id": message.meeting_id,
        "participant_id": message.participant_id,
        "sender_name": message.sender_name,
        "content": message.content,
        "created_at": message.created_at.isoformat() if message.created_at else None,
    }


def serialize_signal(signal: Signal) -> dict[str, Any]:
    return {
        "id": signal.id,
        "sender_id": signal.sender_id,
        "recipient_id": signal.recipient_id,
        "kind": signal.kind,
        "payload": signal.payload,
        "created_at": signal.created_at.isoformat() if signal.created_at else None,
    }
