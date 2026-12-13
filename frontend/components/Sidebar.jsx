"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, PlusSquare, Video, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/join", label: "Join Meeting", icon: PlusSquare },
  { href: "/schedule", label: "Schedule", icon: Calendar },
];

export default function Sidebar({ open = false, onClose, onInstantMeeting }) {
  const pathname = usePathname();

  const navContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between lg:hidden pb-3 mb-2 border-b border-slate-200">
          <span className="font-semibold text-slate-900">Navigation</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                active
                  ? "bg-blue-50 text-zoom-blue"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}

        {onInstantMeeting && (
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onInstantMeeting();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-zoom-orange transition"
          >
            <Video className="w-4 h-4" />
            New Instant Meeting
          </button>
        )}
      </div>

      <div className="bg-slate-100/90 rounded-2xl p-3.5 border border-slate-200/70">
        <p className="text-xs font-semibold text-slate-700">Zoom Clone MVT</p>
        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
          Next.js client UI + Django JSON views + Turso SQLite cloud storage.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200/80 min-h-[calc(100vh-4rem)]">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onClose}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full shadow-2xl z-10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
