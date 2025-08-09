import Link from "next/link";

export default function Page() {
  return (
    <main className="max-w-6xl mx-auto px-6 py-16">
      <section className="text-center">
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Numora</h1>
        <p className="mt-3 text-slate-600 text-lg">A simple, friendly way to plan exits, budgets, and allocations.</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link href="/planner" className="px-5 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800">Open Planner</Link>
          <Link href="/about" className="px-5 py-3 rounded-2xl border border-slate-300 bg-white hover:bg-slate-100">Learn more</Link>
        </div>
      </section>

      <section className="mt-16 grid md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white border border-slate-200">
          <h3 className="font-semibold">Tranche-based planning</h3>
          <p className="mt-2 text-sm text-slate-600">Set multiple sell targets by % gain with % of remaining or total.</p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200">
          <h3 className="font-semibold">Live prices (opt-in)</h3>
          <p className="mt-2 text-sm text-slate-600">Auto-refresh via CoinGecko or enter your own prices manually.</p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200">
          <h3 className="font-semibold">Export & share</h3>
          <p className="mt-2 text-sm text-slate-600">Save locally, export CSV, and share your plan.</p>
        </div>
      </section>
    </main>
  );
}
