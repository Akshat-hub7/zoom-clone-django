"use client";

let cachedCsrfToken = "";

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

export async function ensureCsrf(forceRefresh = false) {
  if (!forceRefresh) {
    const cookieToken = readCookie("csrftoken");
    if (cookieToken) {
      cachedCsrfToken = cookieToken;
      return cookieToken;
    }
    if (cachedCsrfToken) {
      return cachedCsrfToken;
    }
  }
  const res = await fetch("/api/csrf/", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    cachedCsrfToken = readCookie("csrftoken") || data.csrfToken || "";
  }
  return cachedCsrfToken;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiGet(path) {
  const res = await fetch(path, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

export async function apiPost(path, body = {}) {
  let token = await ensureCsrf();
  let res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": token,
    },
    body: JSON.stringify(body),
  });

  // If CSRF token rotated (e.g. after auto-login), refresh once and retry
  const contentType = res.headers.get("content-type") || "";
  if (res.status === 403 && !contentType.includes("application/json")) {
    token = await ensureCsrf(true);
    res = await fetch(path, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify(body),
    });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

export function formatMeetingCode(code) {
  const digits = String(code || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return String(code || "");
}

export function extractMeetingCode(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const urlMatch = text.match(/\/join\/(\d{10})/);
  if (urlMatch) return urlMatch[1];
  const idLabelMatch = text.match(/Meeting\s*ID\s*:\s*([\d\s-]{10,18})/i);
  if (idLabelMatch) {
    const digits = idLabelMatch[1].replace(/\D/g, "");
    if (digits.length === 10) return digits;
  }
  const digitsMatch = text.match(/(\d[\d\s-]{8,14}\d)/);
  if (digitsMatch) {
    const digits = digitsMatch[1].replace(/\D/g, "");
    if (digits.length === 10) return digits;
  }
  const allDigits = text.replace(/\D/g, "");
  return allDigits.length === 10 ? allDigits : "";
}

export function getInviteUrl(code) {
  const digits = String(code || "").replace(/\D/g, "");
  if (typeof window !== "undefined") {
    return `${window.location.origin}/join/${digits}`;
  }
  return `/join/${digits}`;
}

export function formatInviteText(meeting, hostFallback = "Host") {
  if (!meeting) return "";
  const host = meeting.host_name || hostFallback;
  const topic = meeting.title || "Zoom Meeting";
  const url = getInviteUrl(meeting.meeting_code);
  const formattedId = formatMeetingCode(meeting.meeting_code);
  const intro = meeting.is_scheduled
    ? `${host} is inviting you to a scheduled Zoom meeting.`
    : `${host} is inviting you to a Zoom meeting.`;
  return `${intro}\n\nTopic: ${topic}\n\nJoin Zoom Meeting\n${url}\n\nMeeting ID: ${formattedId}`;
}

export function formatLocalDateTime(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatLocalTimeRange(isoString, durationMinutes = 30) {
  if (!isoString) return "";
  const start = new Date(isoString);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const fmt = { hour: "numeric", minute: "2-digit" };
  return `${start.toLocaleTimeString([], fmt)} – ${end.toLocaleTimeString([], fmt)}`;
}

// High-level API helpers
export const api = {
  getMe: () => apiGet("/api/me/"),
  login: (payload) => apiPost("/api/auth/login/", payload),
  signup: (payload) => apiPost("/api/auth/signup/", payload),
  logout: () => apiPost("/api/auth/logout/", {}),
  getUpcoming: (q = "") =>
    apiGet(`/api/meetings/upcoming/${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  getRecent: (q = "") =>
    apiGet(`/api/meetings/recent/${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  createInstant: (payload = {}) => apiPost("/api/meetings/instant/", payload),
  scheduleMeeting: (payload) => apiPost("/api/meetings/schedule/", payload),
  getMeeting: (code) => apiGet(`/api/meetings/${encodeURIComponent(code)}/`),
  joinMeeting: (code, payload) =>
    apiPost(`/api/meetings/${encodeURIComponent(code)}/join/`, payload),
  leaveMeeting: (code, payload = {}) =>
    apiPost(`/api/meetings/${encodeURIComponent(code)}/leave/`, payload),
  leaveMeetingKeepalive: (code, participantId) => {
    if (typeof window === "undefined" || !code || !participantId) return;
    const token = readCookie("csrftoken") || cachedCsrfToken;
    fetch(`/api/meetings/${encodeURIComponent(code)}/leave/`, {
      method: "POST",
      keepalive: true,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": token,
      },
      body: JSON.stringify({ participant_id: participantId }),
    }).catch(() => {});
  },
  pollRoom: (code, { participantId, afterMsg = 0, afterSig = 0 }) => {
    const params = new URLSearchParams();
    if (participantId) params.set("participant_id", String(participantId));
    params.set("after_msg", String(afterMsg));
    params.set("after_sig", String(afterSig));
    return apiGet(`/api/meetings/${encodeURIComponent(code)}/participants/?${params.toString()}`);
  },
  updateMedia: (code, payload) =>
    apiPost(`/api/meetings/${encodeURIComponent(code)}/media/`, payload),
  sendChat: (code, payload) =>
    apiPost(`/api/meetings/${encodeURIComponent(code)}/chat/`, payload),
  sendSignal: (code, payload) =>
    apiPost(`/api/meetings/${encodeURIComponent(code)}/signal/`, payload),
  muteAll: (code) => apiPost(`/api/meetings/${encodeURIComponent(code)}/mute-all/`, {}),
  muteParticipant: (id, isMuted = true) =>
    apiPost(`/api/participants/${id}/mute/`, { is_muted: isMuted }),
  removeParticipant: (id) => apiPost(`/api/participants/${id}/remove/`, {}),
};
