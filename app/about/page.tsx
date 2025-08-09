export default function Page() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-3xl font-semibold">About Numora</h1>
      <p className="mt-3 text-slate-700">
        Numora is a lightweight planner for exits, budgets, and allocations.
        It started as a simple crypto exit tool and is growing into a broader
        personal finance companion.
      </p>
      <p className="mt-4 text-slate-700">
        Current feature: the Planner lets you create tranches (targets) and instantly
        see units sold, proceeds, basis, and profit per tranche, with portfolio totals.
      </p>
    </main>
  );
}
