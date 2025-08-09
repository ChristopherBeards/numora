export default function Page() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-3xl font-semibold">Privacy</h1>
      <p className="mt-3 text-slate-700">
        Numora stores your plans locally in your browser by default. We do not collect or transmit
        your data. If cloud sync is added in the future, you'll be able to opt in and review the policy here.
      </p>
      <h2 className="mt-8 text-xl font-semibold">Data we use</h2>
      <ul className="mt-2 list-disc pl-6 text-slate-700">
        <li>Local storage for your assets, tranches, and preferences</li>
        <li>CoinGecko public API for live prices (no account data sent)</li>
      </ul>
    </main>
  );
}
