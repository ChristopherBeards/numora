"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";

// ---------- Types ----------
export type Tranche = { id: string; gainPct: number; allocPct: number; };
export type Asset = {
  id: string; symbol: string; name?: string; holdings: number;
  avgCost: number; currentPrice: number; useLivePrice: boolean; tranches: Tranche[];
};

export default function Page() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <NumoraApp />
    </div>
  );
}

const currency = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD" });
const pct = (n: number) => `${n.toFixed(2)}%`;
const uid = () => Math.random().toString(36).slice(2, 10);

const STORAGE_KEY = "numora_v0.2";
function useLocalStorage<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(state)); } catch {} }, [key, state]);
  return [state, setState] as const;
}

async function fetchCoinList(): Promise<{ id: string; symbol: string; name: string }[]> {
  const res = await fetch("https://api.coingecko.com/api/v3/coins/list");
  if (!res.ok) throw new Error("Failed to fetch coin list");
  return res.json();
}
async function fetchPricesBySymbols(symbols: string[]): Promise<Record<string, number>> {
  let coinList: { id: string; symbol: string; name: string }[] = [];
  const cache = sessionStorage.getItem("cg_list"); if (cache) coinList = JSON.parse(cache); else {
    coinList = await fetchCoinList(); sessionStorage.setItem("cg_list", JSON.stringify(coinList));
  }
  const wanted = symbols.map((s) => s.toLowerCase());
  const mapSymToId: Record<string, string> = {};
  for (const s of wanted) { const hit = coinList.find((c) => c.symbol === s); if (hit) mapSymToId[s] = hit.id; }
  const ids = Object.values(mapSymToId); if (ids.length === 0) return {};
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd`;
  const res = await fetch(url); if (!res.ok) throw new Error("Failed to fetch prices"); const data = await res.json();
  const out: Record<string, number> = {}; Object.entries(mapSymToId).forEach(([sym, id]) => { if ((data as any)[id]?.usd != null) out[sym.toUpperCase()] = Number((data as any)[id].usd); });
  return out;
}

function computeTranches(asset: Asset, ofRemaining: boolean) {
  let remainingUnits = asset.holdings;
  const rows = asset.tranches.map((t) => {
    const targetPrice = asset.currentPrice * (1 + t.gainPct / 100);
    const baseUnits = ofRemaining ? remainingUnits : asset.holdings;
    const unitsToSell = baseUnits * (t.allocPct / 100);
    const gross = unitsToSell * targetPrice;
    const basis = unitsToSell * asset.avgCost;
    const profit = gross - basis;
    if (ofRemaining) remainingUnits = Math.max(0, remainingUnits - unitsToSell);
    return { t, targetPrice, unitsToSell, gross, basis, profit };
  });
  const totals = rows.reduce((acc, r) => { acc.units += r.unitsToSell; acc.gross += r.gross; acc.basis += r.basis; acc.profit += r.profit; return acc; }, { units: 0, gross: 0, basis: 0, profit: 0 });
  const allocSum = asset.tranches.reduce((s, t) => s + (t.allocPct || 0), 0);
  return { rows, totals, allocSum };
}

const seedAssets: Asset[] = [
  { id: uid(), symbol: "ADA", name: "Cardano", holdings: 28706.070494, avgCost: 0.805, currentPrice: 0.4, useLivePrice: true,
    tranches: [ { id: uid(), gainPct: 100, allocPct: 20 }, { id: uid(), gainPct: 200, allocPct: 30 }, { id: uid(), gainPct: 400, allocPct: 30 }, { id: uid(), gainPct: 800, allocPct: 20 } ] },
  { id: uid(), symbol: "LINK", name: "Chainlink", holdings: 528.77, avgCost: 14.5, currentPrice: 12, useLivePrice: true,
    tranches: [ { id: uid(), gainPct: 100, allocPct: 25 }, { id: uid(), gainPct: 200, allocPct: 25 }, { id: uid(), gainPct: 400, allocPct: 25 }, { id: uid(), gainPct: 800, allocPct: 25 } ] },
];

function NumoraApp() {
  const [assets, setAssets] = useLocalStorage<Asset[]>(STORAGE_KEY + ":assets", seedAssets);
  const [selectedId, setSelectedId] = useLocalStorage<string | null>(STORAGE_KEY + ":selected", seedAssets[0]?.id ?? null);
  const [ofRemaining, setOfRemaining] = useLocalStorage<boolean>(STORAGE_KEY + ":ofRemaining", true);
  const refreshMs = 120_000; const timerRef = useRef<number | null>(null);
  const selected = assets.find(a => a.id === selectedId) ?? null;

  async function refreshPrices(symbols: string[]) {
    try { const prices = await fetchPricesBySymbols(symbols);
      setAssets((prev) => prev.map(a => (!a.useLivePrice ? a : (prices[a.symbol.toUpperCase()] ? { ...a, currentPrice: prices[a.symbol.toUpperCase()] } : a))));
    } catch {}
  }

  useEffect(() => {
    const syms = assets.filter(a => a.useLivePrice).map(a => a.symbol.toUpperCase());
    if (syms.length === 0) return;
    refreshPrices(syms);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => refreshPrices(syms), refreshMs);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets.map(a=>a.symbol + (a.useLivePrice?"1":"0")).join(",")]);

  const portfolioTotals = useMemo(() => assets.reduce((acc, a) => {
    const { totals } = computeTranches(a, ofRemaining); acc.gross += totals.gross; acc.basis += totals.basis; acc.profit += totals.profit; return acc;
  }, { gross: 0, basis: 0, profit: 0 }), [assets, ofRemaining]);

  const addAsset = () => { const a: Asset = { id: uid(), symbol: "NEW", name: "New Asset", holdings: 0, avgCost: 0, currentPrice: 0, useLivePrice: false, tranches: [] }; setAssets(prev => [...prev, a]); setSelectedId(a.id); };
  const removeAsset = (id: string) => { setAssets(prev => prev.filter(a => a.id !== id)); if (selectedId === id) setSelectedId(assets.find(a => a.id !== id)?.id ?? null); };
  const updateAsset = (id: string, patch: Partial<Asset>) => setAssets(prev => prev.map(a => a.id === id ? { ...a, ...patch } : a));
  const addTranche = (assetId: string) => updateAsset(assetId, { tranches: [...(assets.find(a=>a.id===assetId)?.tranches ?? []), { id: uid(), gainPct: 100, allocPct: 10 }] });
  const removeTranche = (assetId: string, tid: string) => updateAsset(assetId, { tranches: (assets.find(a=>a.id===assetId)?.tranches ?? []).filter(t => t.id !== tid) });

  const exportCSV = () => {
    let lines: string[] = [];
    lines.push(["Symbol","Name","Holdings","AvgCost","CurrentPrice","Mode","TrancheGain%","TrancheAlloc%","TargetPrice","Units","Gross","Basis","Profit"].join(","));
    for (const a of assets) {
      const { rows } = computeTranches(a, ofRemaining);
      if (rows.length === 0) lines.push([a.symbol,a.name??"",String(a.holdings),String(a.avgCost),String(a.currentPrice),(ofRemaining?"Remaining":"Total"),"","","","","","",""].join(","));
      else for (const r of rows) lines.push([a.symbol,a.name??"",String(a.holdings),String(a.avgCost),String(a.currentPrice),(ofRemaining?"Remaining":"Total"),String(r.t.gainPct),String(r.t.allocPct),String(r.targetPrice),String(r.unitsToSell),String(r.gross),String(r.basis),String(r.profit)].join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `numora_export_${Date.now()}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Numora</h1>
          <p className="text-sm text-slate-600">Plan exits, budgets, and allocations with tranche-based targets.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm bg-white border border-slate-200 rounded-xl px-3 py-2">
            <input type="checkbox" checked={ofRemaining} onChange={(e)=>setOfRemaining(e.target.checked)} />
            % of remaining (toggle for % of total)
          </label>
          <button onClick={exportCSV} className="px-3 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800">Export CSV</button>
          <button onClick={addAsset} className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 hover:bg-slate-200">Add Asset</button>
        </div>
      </header>

      <div className="grid lg:grid-cols-3 gap-6">
        <aside className="lg:col-span-1 space-y-3">
          {assets.map((a) => {
            const { totals } = computeTranches(a, ofRemaining);
            return (
              <button key={a.id} onClick={()=>setSelectedId(a.id)} className={`w-full text-left p-3 rounded-2xl border transition bg-white ${selectedId===a.id?"border-teal-500/50":"border-slate-200 hover:border-slate-300"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-slate-500">{a.name || a.symbol}</div>
                    <div className="font-medium">{a.symbol}</div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="text-slate-500">Planned Proceeds</div>
                    <div className="font-semibold">{currency(totals.gross)}</div>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-3 text-xs text-slate-600">
                  <div>Holdings: <span className="text-slate-900 font-medium">{a.holdings.toLocaleString(undefined,{maximumFractionDigits:6})}</span></div>
                  <div>Basis: <span className="text-slate-900 font-medium">{currency(a.avgCost)}</span></div>
                  <div>Live: <span className="font-medium">{a.useLivePrice?"On":"Off"}</span></div>
                </div>
              </button>
            );
          })}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white">
            <div className="text-sm text-slate-500">Portfolio Totals</div>
            <div className="mt-1 text-2xl font-semibold">{currency(portfolioTotals.gross)}</div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Basis Sold</div>
                <div className="font-medium">{currency(portfolioTotals.basis)}</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className={`font-semibold ${portfolioTotals.profit>=0?"text-teal-700":"text-rose-600"}`}>{currency(portfolioTotals.profit)}</div>
                <div className="text-slate-500">Profit</div>
              </div>
            </div>
          </div>
        </aside>

        <main className="lg:col-span-2">
          {!selected ? (
            <div className="p-10 text-center border border-dashed border-slate-300 rounded-2xl bg-white">Select or add an asset to start.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <input className="px-3 py-2 rounded-xl bg-white border border-slate-300 w-24" value={selected.symbol} onChange={(e)=>updateAsset(selected.id,{symbol:e.target.value.toUpperCase()})} />
                  <input className="px-3 py-2 rounded-xl bg-white border border-slate-300 flex-1" placeholder="Name (optional)" value={selected.name ?? ""} onChange={(e)=>updateAsset(selected.id,{name:e.target.value})} />
                </div>
                <button onClick={()=>removeAsset(selected.id)} className="px-3 py-2 rounded-2xl bg-rose-600/10 border border-rose-600/30 hover:bg-rose-600/20 text-rose-700 text-sm">Remove</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-3">
                  <NumberField label="Holdings (units)" value={selected.holdings} onChange={(v)=>updateAsset(selected.id,{holdings:v})} />
                </div>
                <div className="md:col-span-3">
                  <NumberField label="Avg Cost ($)" value={selected.avgCost} onChange={(v)=>updateAsset(selected.id,{avgCost:v})} />
                </div>
                <label className="md:col-span-6 p-3 rounded-xl bg-white border border-slate-300 flex flex-col gap-1">
                  <span className="text-sm text-slate-600">Current Price ($)</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input type="number" step="any" className="w-full max-w-[360px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 disabled:opacity-60" value={Number.isFinite(selected.currentPrice)?selected.currentPrice:0} onChange={(e)=>updateAsset(selected.id,{currentPrice:parseFloat(e.target.value || "0")})} disabled={selected.useLivePrice} />
                    <label className="inline-flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selected.useLivePrice} onChange={(e)=>updateAsset(selected.id,{useLivePrice:e.target.checked})} /> Live
                    </label>
                  </div>
                </label>

                <div className="md:col-span-6 p-3 rounded-xl bg-white border border-slate-300 flex flex-col justify-center">
                  <div className="text-sm text-slate-600">Unplanned Allocation</div>
                  <div className="text-lg font-semibold">{pct(Math.max(0, 100 - (selected.tranches.reduce((s,t)=>s+(t.allocPct||0),0))))}</div>
                </div>
                <div className="md:col-span-6 p-3 rounded-xl bg-white border border-slate-300 flex flex-col justify-center">
                  <div className="text-sm text-slate-600">Allocation Mode</div>
                  <div className="text-xs">{ofRemaining ? "% of remaining (default)" : "% of total"}</div>
                </div>
              </div>

              <section className="p-3 rounded-2xl border border-slate-300 bg-white">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Sell Tranches</h2>
                  <button onClick={()=>addTranche(selected.id)} className="px-3 py-1.5 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm">Add Tranche</button>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-slate-600">
                      <tr className="text-left">
                        <th className="py-2 pr-4">Target Gain</th>
                        <th className="py-2 pr-4">Alloc %</th>
                        <th className="py-2 pr-4">Target Price</th>
                        <th className="py-2 pr-4">Units</th>
                        <th className="py-2 pr-4">Gross</th>
                        <th className="py-2 pr-4">Basis</th>
                        <th className="py-2 pr-4">Profit</th>
                        <th className="py-2 pr-4"> </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.tranches.map((t) => {
                        const r = computeTranches(selected, ofRemaining).rows.find(rr=>rr.t.id===t.id)!;
                        return (
                          <tr key={t.id} className="border-t border-slate-200">
                            <td className="py-2 pr-4">
                              <NumberInline value={t.gainPct} suffix="%" onChange={(v)=>updateAsset(selected.id,{ tranches: selected.tranches.map(tt => tt.id===t.id?{...tt, gainPct:v}:tt) })} />
                            </td>
                            <td className="py-2 pr-4">
                              <NumberInline value={t.allocPct} suffix="%" onChange={(v)=>updateAsset(selected.id,{ tranches: selected.tranches.map(tt => tt.id===t.id?{...tt, allocPct:v}:tt) })} />
                            </td>
                            <td className="py-2 pr-4">{currency(r.targetPrice)}</td>
                            <td className="py-2 pr-4">{r.unitsToSell.toLocaleString(undefined,{maximumFractionDigits:6})}</td>
                            <td className="py-2 pr-4">{currency(r.gross)}</td>
                            <td className="py-2 pr-4">{currency(r.basis)}</td>
                            <td className={`py-2 pr-4 ${r.profit>=0?"text-teal-700":"text-rose-600"}`}>{currency(r.profit)}</td>
                            <td className="py-2 pr-2">
                              <button onClick={()=>removeTranche(selected.id, t.id)} className="px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300">Remove</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <AssetTotalsBar asset={selected} ofRemaining={ofRemaining} />
              </section>
            </div>
          )}
        </main>
      </div>

      <footer className="mt-8 text-center text-xs text-slate-500">Numora v0.2 • Live prices via CoinGecko • Data saved locally</footer>
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v:number)=>void }) {
  return (
    <label className="p-3 rounded-xl bg-white border border-slate-300 flex flex-col gap-1">
      <span className="text-sm text-slate-600">{label}</span>
      <input type="number" step="any" className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-300" value={Number.isFinite(value)?value:0} onChange={(e)=>onChange(parseFloat(e.target.value||"0"))} />
    </label>
  );
}
function NumberInline({ value, suffix, onChange }: { value: number; suffix?: string; onChange: (v:number)=>void }) {
  return (
    <div className="inline-flex items-center gap-1">
      <input type="number" step="any" className="w-24 px-2 py-1 rounded-lg bg-slate-50 border border-slate-300" value={Number.isFinite(value)?value:0} onChange={(e)=>onChange(parseFloat(e.target.value||"0"))} />
      {suffix && <span className="text-slate-500">{suffix}</span>}
    </div>
  );
}
function AssetTotalsBar({ asset, ofRemaining }: { asset: Asset; ofRemaining: boolean }) {
  const { totals, allocSum } = React.useMemo(() => computeTranches(asset, ofRemaining), [asset, ofRemaining]);
  return (
    <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 grid md:grid-cols-4 gap-3 items-center">
      <div>
        <div className="text-sm text-slate-600">Total Allocation Planned</div>
        <div className={`text-lg font-semibold ${allocSum>100?"text-rose-600":""}`}>{pct(allocSum)}</div>
      </div>
      <div>
        <div className="text-sm text-slate-600">Gross Proceeds</div>
        <div className="text-lg font-semibold">{currency(totals.gross)}</div>
      </div>
      <div>
        <div className="text-sm text-slate-600">Basis (on units sold)</div>
        <div className="text-lg font-semibold">{currency(totals.basis)}</div>
      </div>
      <div>
        <div className="text-sm text-slate-600">Profit</div>
        <div className={`text-lg font-semibold ${totals.profit>=0?"text-teal-700":"text-rose-600"}`}>{currency(totals.profit)}</div>
      </div>
    </div>
  );
}
