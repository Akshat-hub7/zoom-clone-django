import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import Client, TestCase
from django.utils import timezone

from .models import ChatMessage, Meeting, Participant, Signal

User = get_user_model()


class ZoomCloneApiTests(TestCase):
    def setUp(self):
        self.client = Client()
        call_command("seed")

    def _post_json(self, client, url, data=None):
        return client.post(
            url,
            data=json.dumps(data or {}),
            content_type="application/json",
        )

    def test_seed_creates_alex_morgan_and_expected_meetings(self):
        alex = User.objects.get(username="alex.morgan")
        self.assertEqual(alex.first_name, "Alex")
        self.assertEqual(alex.last_name, "Morgan")
        self.assertEqual(Meeting.objects.filter(status=Meeting.STATUS_LIVE).count(), 1)
        self.assertEqual(
            Meeting.objects.filter(status=Meeting.STATUS_SCHEDULED).count(), 3
        )
        self.assertEqual(Meeting.objects.filter(status=Meeting.STATUS_ENDED).count(), 5)

    def test_csrf_and_auto_login_me(self):
        csrf_res = self.client.get("/api/csrf/")
        self.assertEqual(csrf_res.status_code, 200)
        self.assertIn("csrfToken", csrf_res.json())

        me_res = self.client.get("/api/me/")
        self.assertEqual(me_res.status_code, 200)
        user = me_res.json()["user"]
        self.assertEqual(user["display_name"], "Alex Morgan")
        self.assertEqual(user["username"], "alex.morgan")

    def test_logout_signup_login_flow(self):
        self.client.get("/api/me/")
        logout_res = self._post_json(self.client, "/api/auth/logout/")
        self.assertEqual(logout_res.status_code, 200)

        # After explicit logout, /api/me/ stays logged out
        me_after = self.client.get("/api/me/")
        self.assertIsNone(me_after.json()["user"])

        signup_res = self._post_json(
            self.client,
            "/api/auth/signup/",
            {
                "username": "sam_dev",
                "email": "sam@example.com",
                "password": "password123",
                "full_name": "Sam Rivera",
            },
        )
        self.assertEqual(signup_res.status_code, 201)
        self.assertEqual(signup_res.json()["user"]["display_name"], "Sam Rivera")

        self._post_json(self.client, "/api/auth/logout/")
        login_res = self._post_json(
            self.client,
            "/api/auth/login/",
            {"username": "sam@example.com", "password": "password123"},
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()["user"]["username"], "sam_dev")

    def test_upcoming_and_recent_lists_and_search(self):
        up_res = self.client.get("/api/meetings/upcoming/")
        self.assertEqual(up_res.status_code, 200)
        self.assertEqual(len(up_res.json()["meetings"]), 3)
        self.assertEqual(len(up_res.json()["live"]), 1)

        rec_res = self.client.get("/api/meetings/recent/")
        self.assertEqual(rec_res.status_code, 200)
        self.assertEqual(len(rec_res.json()["meetings"]), 5)

        search_res = self.client.get("/api/meetings/upcoming/?q=Standup")
        self.assertEqual(len(search_res.json()["meetings"]), 1)

    def test_instant_schedule_join_chat_signal_host_controls_and_leave(self):
        # Auto-login host
        self.client.get("/api/me/")

        # Schedule a meeting
        future = (timezone.now() + timedelta(hours=3)).isoformat()
        sched_res = self._post_json(
            self.client,
            "/api/meetings/schedule/",
            {
                "title": "Design Critique",
                "description": "Review screens",
                "scheduled_start": future,
                "duration_minutes": 45,
            },
        )
        self.assertEqual(sched_res.status_code, 201)
        sched_code = sched_res.json()["meeting"]["meeting_code"]
        self.assertEqual(len(sched_code), 10)

        # Create instant meeting
        inst_res = self._post_json(self.client, "/api/meetings/instant/", {})
        self.assertEqual(inst_res.status_code, 201)
        meeting = inst_res.json()["meeting"]
        host_p = inst_res.json()["participant"]
        code = meeting["meeting_code"]
        self.assertEqual(meeting["title"], "Alex's Meeting")
        self.assertEqual(meeting["status"], "live")
        self.assertTrue(host_p["is_host"])

        # Guest client validates and joins meeting
        guest = Client()
        detail_res = guest.get(f"/api/meetings/{code}/")
        self.assertEqual(detail_res.status_code, 200)

        bad_detail = guest.get("/api/meetings/0000000000/")
        self.assertEqual(bad_detail.status_code, 404)

        join_res = self._post_json(
            guest,
            f"/api/meetings/{code}/join/",
            {"display_name": "Guest Maya"},
        )
        self.assertEqual(join_res.status_code, 200)
        guest_p = join_res.json()["participant"]
        self.assertFalse(guest_p["is_host"])

        # Non-host cannot mute-all or remove (403)
        self.assertEqual(
            self._post_json(guest, f"/api/meetings/{code}/mute-all/").status_code,
            403,
        )
        self.assertEqual(
            self._post_json(guest, f"/api/participants/{host_p['id']}/mute/").status_code,
            403,
        )
        self.assertEqual(
            self._post_json(guest, f"/api/participants/{host_p['id']}/remove/").status_code,
            403,
        )

        # Guest sends chat message and WebRTC offer signal to host
        chat_res = self._post_json(
            guest,
            f"/api/meetings/{code}/chat/",
            {"participant_id": guest_p["id"], "content": "Hello from Maya!"},
        )
        self.assertEqual(chat_res.status_code, 201)

        sig_res = self._post_json(
            guest,
            f"/api/meetings/{code}/signal/",
            {
                "sender_id": guest_p["id"],
                "recipient_id": host_p["id"],
                "kind": "offer",
                "payload": {"type": "offer", "sdp": "v=0..."},
            },
        )
        self.assertEqual(sig_res.status_code, 201)

        # Host polls participants + messages + signals
        poll_res = self.client.get(
            f"/api/meetings/{code}/participants/?participant_id={host_p['id']}&after_msg=0&after_sig=0"
        )
        self.assertEqual(poll_res.status_code, 200)
        poll_data = poll_res.json()
        self.assertEqual(len(poll_data["participants"]), 2)
        self.assertEqual(len(poll_data["messages"]), 1)
        self.assertEqual(len(poll_data["signals"]), 1)

        # Host mutes all and removes guest
        mute_all_res = self._post_json(self.client, f"/api/meetings/{code}/mute-all/")
        self.assertEqual(mute_all_res.status_code, 200)
        guest_p_db = Participant.objects.get(id=guest_p["id"])
        self.assertTrue(guest_p_db.is_muted)

        rem_res = self._post_json(
            self.client, f"/api/participants/{guest_p['id']}/remove/"
        )
        self.assertEqual(rem_res.status_code, 200)
        self.assertEqual(rem_res.json()["participant"]["status"], "removed")

        # Host leaves -> ends meeting
        leave_res = self._post_json(
            self.client,
            f"/api/meetings/{code}/leave/",
            {"participant_id": host_p["id"]},
        )
        self.assertEqual(leave_res.status_code, 200)
        self.assertEqual(leave_res.json()["meeting"]["status"], "ended")

        # Joining ended meeting returns 400
        rejoin_res = self._post_json(
            guest,
            f"/api/meetings/{code}/join/",
            {"display_name": "Late Joiner"},
        )
        self.assertEqual(rejoin_res.status_code, 400)

    def test_stale_participant_auto_removed_from_meeting(self):
        self.client.get("/api/me/")
        inst = self._post_json(self.client, "/api/meetings/instant/", {}).json()
        code = inst["meeting"]["meeting_code"]
        host_p = inst["participant"]

        guest = Client()
        guest_join = self._post_json(
            guest,
            f"/api/meetings/{code}/join/",
            {"display_name": "Disconnected Guest"},
        ).json()
        guest_p = guest_join["participant"]

        # Simulate guest closing tab without calling /leave/ (last_seen_at > 18s ago)
        Participant.objects.filter(id=guest_p["id"]).update(
            last_seen_at=timezone.now() - timedelta(seconds=30)
        )

        poll_res = self.client.get(
            f"/api/meetings/{code}/participants/?participant_id={host_p['id']}"
        )
        self.assertEqual(poll_res.status_code, 200)
        ids = [p["id"] for p in poll_res.json()["participants"]]
        self.assertEqual(ids, [host_p["id"]])
        self.assertEqual(
            Participant.objects.get(id=guest_p["id"]).status,
            Participant.STATUS_LEFT,
        )
