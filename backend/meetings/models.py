from django.conf import settings
from django.db import models
from django.utils import timezone


class Meeting(models.Model):
    STATUS_SCHEDULED = "scheduled"
    STATUS_LIVE = "live"
    STATUS_ENDED = "ended"
    STATUS_CHOICES = [
        (STATUS_SCHEDULED, "Scheduled"),
        (STATUS_LIVE, "Live"),
        (STATUS_ENDED, "Ended"),
    ]

    meeting_code = models.CharField(max_length=10, unique=True, db_index=True)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    host = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="hosted_meetings",
    )
    is_scheduled = models.BooleanField(default=False)
    scheduled_start = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.IntegerField(default=30)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_SCHEDULED,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.meeting_code})"


class Participant(models.Model):
    STATUS_JOINED = "joined"
    STATUS_LEFT = "left"
    STATUS_REMOVED = "removed"
    STATUS_CHOICES = [
        (STATUS_JOINED, "Joined"),
        (STATUS_LEFT, "Left"),
        (STATUS_REMOVED, "Removed"),
    ]

    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.CASCADE,
        related_name="participants",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="participations",
    )
    display_name = models.CharField(max_length=100)
    is_host = models.BooleanField(default=False)
    is_muted = models.BooleanField(default=False)
    is_video_off = models.BooleanField(default=False)
    is_screen_sharing = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_JOINED,
        db_index=True,
    )
    joined_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(null=True, blank=True, db_index=True)
    left_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-is_host", "joined_at"]

    def __str__(self) -> str:
        return f"{self.display_name} in {self.meeting.meeting_code}"


class ChatMessage(models.Model):
    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    participant = models.ForeignKey(
        Participant,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="messages",
    )
    sender_name = models.CharField(max_length=100)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.sender_name}: {self.content[:30]}"


class Signal(models.Model):
    KIND_OFFER = "offer"
    KIND_ANSWER = "answer"
    KIND_ICE = "ice"
    KIND_BYE = "bye"
    KIND_CHOICES = [
        (KIND_OFFER, "Offer"),
        (KIND_ANSWER, "Answer"),
        (KIND_ICE, "ICE Candidate"),
        (KIND_BYE, "Bye"),
    ]

    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.CASCADE,
        related_name="signals",
    )
    sender = models.ForeignKey(
        Participant,
        on_delete=models.CASCADE,
        related_name="sent_signals",
    )
    recipient = models.ForeignKey(
        Participant,
        on_delete=models.CASCADE,
        related_name="received_signals",
    )
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    payload = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
