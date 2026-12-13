"use client";

import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";

export default function ChatPanel({ messages, onSendMessage, onClose }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await onSendMessage(text);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 bg-black/55 z-30 lg:hidden"
        onClick={onClose}
      />

      <aside className="fixed inset-x-0 bottom-0 h-[70dvh] rounded-t-2xl lg:rounded-none lg:static lg:h-auto lg:w-80 bg-[#1E1E20] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col z-40 shadow-2xl lg:shadow-none shrink-0">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Meeting Chat</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat panel"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center px-4">
              <p className="text-xs text-slate-400">
                Messages sent here are visible to everyone in the meeting.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-300">
                    {m.sender_name}
                  </span>
                  {m.created_at && (
                    <span className="text-[10px] text-slate-500">
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm text-slate-100 bg-white/5 rounded-xl px-3 py-2 break-words">
                  {m.content}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-white/10 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type message here..."
            maxLength={2000}
            className="flex-1 px-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-zoom-blue outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-zoom-blue hover:bg-zoom-blueHover disabled:opacity-40 text-white transition shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </>
  );
}
