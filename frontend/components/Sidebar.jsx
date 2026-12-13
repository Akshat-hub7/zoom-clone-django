"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, PlusSquare, Video, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/join", label: "Join", icon: PlusSquare },
  { href: "/schedule", label: "Schedule", icon: Calendar },
];

export default function Sidebar({ open = false, onClose, onInstantMeeting }) {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop Zoom-style rail */}
      <aside className="hidden lg:flex flex-col justify-between w-20 xl:w-56 shrink-0 bg-white border-r border-slate-200/80 min-h-[calc(100dvh-4rem)] py-4 px-2 xl:px-3">
        <div className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col xl:flex-row items-center xl:justify-start justify-center gap-1 xl:gap-3 px-2 xl:px-3.5 py-2.5 rounded-xl text-[11px] xl:text-sm font-medium transition ${
                  active
                    ? "bg-blue-50 text-zoom-blue font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-5 h-5 xl:w-4 xl:h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {onInstantMeeting && (
            <button
              type="button"
              onClick={onInstantMeeting}
              className="w-full flex flex-col xl:flex-row items-center xl:justify-start justify-center gap-1 xl:gap-3 px-2 xl:px-3.5 py-2.5 rounded-xl text-[11px] xl:text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-zoom-orange transition"
            >
              <Video className="w-5 h-5 xl:w-4 xl:h-4 shrink-0" />
              <span className="xl:hidden">Meet</span>
              <span className="hidden xl:inline">New Meeting</span>
            </button>
          )}
        </div>

        <div className="hidden xl:block bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70">
          <p className="text-xs font-semibold text-slate-700">Zoom Workplace</p>
          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            HD video meetings, instant invites, and host controls.
          </p>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={onClose}
          />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full shadow-2xl z-10 flex flex-col justify-between p-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200">
                <span className="font-semibold text-slate-900">Zoom Workplace</span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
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
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition ${
                      active
                        ? "bg-blue-50 text-zoom-blue font-semibold"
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
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-zoom-orange transition"
                >
                  <Video className="w-4 h-4" />
                  New Instant Meeting
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
