from django.contrib import admin
from .models import ChatMessage, Meeting, Participant, Signal


@admin.register(Meeting)
class MeetingAdmin(admin.ModelAdmin):
    list_display = ("meeting_code", "title", "host", "status", "is_scheduled", "scheduled_start")
    list_filter = ("status", "is_scheduled")
    search_fields = ("meeting_code", "title", "host__username")


@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ("display_name", "meeting", "is_host", "status", "is_muted", "is_video_off")
    list_filter = ("status", "is_host")


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    list_display = ("meeting", "sender_name", "content", "created_at")


@admin.register(Signal)
class SignalAdmin(admin.ModelAdmin):
    list_display = ("meeting", "sender", "recipient", "kind", "created_at")
