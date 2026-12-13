from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from meetings.models import ChatMessage, Meeting, Participant
from meetings.utils import ensure_default_user


class Command(BaseCommand):
    help = "Seed the Zoom Clone database with Alex Morgan, 3 upcoming, 5 past, and 1 live meeting."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing seeded meetings for Alex Morgan before seeding.",
        )

    def handle(self, *args, **options):
        user = ensure_default_user()

        if options.get("reset"):
            Meeting.objects.filter(host=user).delete()

        if Meeting.objects.filter(host=user).exists():
            self.stdout.write(
                self.style.WARNING("Seed data already exists for Alex Morgan. Use --reset to recreate.")
            )
            return

        now = timezone.now()

        # 1 Live meeting
        live_meeting = Meeting.objects.create(
            meeting_code="8429104752",
            title="Product Design Sync",
            description="Live review of the mobile meeting controls and layout polish.",
            host=user,
            is_scheduled=False,
            duration_minutes=45,
            status=Meeting.STATUS_LIVE,
            started_at=now - timedelta(minutes=12),
        )
        Participant.objects.create(
            meeting=live_meeting,
            user=user,
            display_name="Alex Morgan",
            is_host=True,
            is_muted=False,
            is_video_off=False,
            status=Participant.STATUS_JOINED,
        )
        Participant.objects.create(
            meeting=live_meeting,
            display_name="Priya Nair",
            is_host=False,
            is_muted=False,
            is_video_off=False,
            status=Participant.STATUS_JOINED,
        )
        Participant.objects.create(
            meeting=live_meeting,
            display_name="Jordan Lee",
            is_host=False,
            is_muted=True,
            is_video_off=True,
            status=Participant.STATUS_JOINED,
        )
        ChatMessage.objects.create(
            meeting=live_meeting,
            sender_name="Priya Nair",
            content="Welcome everyone! Sharing the updated timeline notes shortly.",
        )

        # 3 Upcoming meetings
        upcoming_specs = [
            (
                "3910472819",
                "Weekly Engineering Standup",
                "Sprint blockers, deployment readiness, and API latency check.",
                now + timedelta(hours=2),
                30,
            ),
            (
                "5172849201",
                "Q4 Roadmap & Architecture Review",
                "Walkthrough of backend scaling and WebRTC signaling milestones.",
                now + timedelta(days=1, hours=3),
                60,
            ),
            (
                "6281930457",
                "Customer Onboarding Demo",
                "Live product walkthrough and Q&A with enterprise stakeholders.",
                now + timedelta(days=2, hours=5),
                45,
            ),
        ]
        for code, title, desc, start_dt, dur in upcoming_specs:
            Meeting.objects.create(
                meeting_code=code,
                title=title,
                description=desc,
                host=user,
                is_scheduled=True,
                scheduled_start=start_dt,
                duration_minutes=dur,
                status=Meeting.STATUS_SCHEDULED,
            )

        # 5 Past (ended) meetings
        past_specs = [
            (
                "7348192045",
                "Frontend Accessibility Audit",
                "Keyboard navigation and contrast pass across dashboard views.",
                now - timedelta(hours=4),
                40,
            ),
            (
                "2948173650",
                "Database Migration Dry Run",
                "Verified Turso libSQL schema migrations and query timing.",
                now - timedelta(days=1, hours=2),
                30,
            ),
            (
                "4819203746",
                "Design System Kickoff",
                "Aligned on Zoom blue, dark room palette, and Inter typography.",
                now - timedelta(days=2, hours=5),
                45,
            ),
            (
                "9102837465",
                "API Security & CSRF Walkthrough",
                "Reviewed first-party rewrite proxy and cookie flags.",
                now - timedelta(days=4, hours=1),
                30,
            ),
            (
                "1647283950",
                "All-Hands Monthly Townhall",
                "Company updates, milestones, and open Q&A.",
                now - timedelta(days=6, hours=3),
                60,
            ),
        ]
        for code, title, desc, start_dt, dur in past_specs:
            ended = start_dt + timedelta(minutes=dur)
            past_m = Meeting.objects.create(
                meeting_code=code,
                title=title,
                description=desc,
                host=user,
                is_scheduled=True,
                scheduled_start=start_dt,
                duration_minutes=dur,
                status=Meeting.STATUS_ENDED,
                started_at=start_dt,
                ended_at=ended,
            )
            Participant.objects.create(
                meeting=past_m,
                user=user,
                display_name="Alex Morgan",
                is_host=True,
                status=Participant.STATUS_LEFT,
                left_at=ended,
            )

        self.stdout.write(
            self.style.SUCCESS(
                "Seeded Alex Morgan with 1 live, 3 upcoming, and 5 past meetings."
            )
        )
