import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Numora",
  description: "Plan exits, budgets, and allocations with tranche-based targets.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="border-b border-slate-200 bg-white/80 backdrop-blur">
          <nav className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
            <Link href="/" className="font-semibold">Numora</Link>
            <div className="flex items-center gap-4 text-sm">
              <Link href="/planner" className="hover:underline">Planner</Link>
              <Link href="/about" className="hover:underline">About</Link>
              <Link href="/privacy" className="hover:underline">Privacy</Link>
            </div>
          </nav>
        </div>
        {children}
        <footer className="mt-12 py-8 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Numora
        </footer>
      </body>
    </html>
  );
}
