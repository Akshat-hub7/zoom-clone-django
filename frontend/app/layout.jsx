import "./globals.css";

export const metadata = {
  title: "Zoom Workplace — Video Conferencing & Meetings",
  description:
    "Modern video meetings, scheduling, and collaboration built with Next.js, Django, and Turso.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans bg-zoom-bg text-slate-900 min-h-screen">
        {children}
      </body>
    </html>
  );
}
