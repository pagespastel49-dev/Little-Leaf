import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "../lib/currency";
import { productStats, revenueSeries } from "../lib/api";
import { useAsync } from "../lib/hooks";

type Preset = "7d" | "30d" | "month" | "lastMonth" | "3m" | "6m" | "year" | "custom";
const PRESETS: { id: Preset; label: string }[] = [
  { id: "7d", label: "Last 7 days" }, { id: "30d", label: "Last 30 days" }, { id: "month", label: "This month" },
  { id: "lastMonth", label: "Last month" }, { id: "3m", label: "Last 3 months" }, { id: "6m", label: "Last 6 months" },
  { id: "year", label: "This year" }, { id: "custom", label: "Custom" }];
const iso = (d: Date) => d.toISOString().slice(0, 10);
function rangeOf(p: Preset, custom: { from: string; to: string }): { from: string; to: string } {
  const now = new Date();
  switch (p) {
    case "7d": return { from: iso(new Date(now.setDate(now.getDate() - 6))), to: iso(new Date()) };
    case "30d": return { from: iso(new Date(now.setDate(now.getDate() - 29))), to: iso(new Date()) };
    case "month": return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(new Date()) };
    case "lastMonth": return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) };
    case "3m": return { from: iso(new Date(now.setMonth(now.getMonth() - 3))), to: iso(new Date()) };
    case "6m": return { from: iso(new Date(now.setMonth(now.getMonth() - 6))), to: iso(new Date()) };
    case "year": return { from: iso(new Date(now.getFullYear(), 0, 1)), to: iso(new Date()) };
    case "custom": return custom;
  }
}
const chartTip = { border: "2px solid #202020", borderRadius: 12, fontWeight: 700 };

export default function OwnerAnalytics() {
  const [preset, setPreset] = useState<Preset>("30d");
  const [custom, setCustom] = useState({ from: iso(new Date(Date.now() - 29 * 864e5)), to: iso(new Date()) });
  const { from, to } = rangeOf(preset, custom);
  const rev = useAsync(() => revenueSeries(from, to), [from, to]);
  const prods = useAsync(() => productStats(from, to), [from, to]);
  const revRows = useMemo(() => (rev.data ?? []).map((d) => ({ name: d.label, revenue: Number(d.revenue), orders: Number(d.orders) })), [rev.data]);
  const prodRows = useMemo(() => (prods.data ?? []).map((p) => ({ name: p.product_name, Units: Number(p.units), Revenue: Number(p.revenue) })), [prods.data]);
  const emptyRev = !rev.loading && !rev.error && revRows.every((r) => r.revenue === 0 && r.orders === 0);
  return (
    <div className="space-y-6">
      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-lg font-extrabold">Revenue</h2><p className="text-xs font-semibold text-text/60">Verified payments, net of refunds</p></div>
          <div className="flex flex-wrap gap-1 rounded-xl border-2 border-ink bg-mint p-1" role="tablist">
            {PRESETS.map((p) => (
              <button key={p.id} role="tab" aria-selected={preset === p.id} onClick={() => setPreset(p.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-bold transition ${preset === p.id ? "bg-leaf outline outline-2 outline-ink" : "hover:bg-leaf-light"}`}>{p.label}</button>))}
          </div>
        </div>
        {preset === "custom" && <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-bold">
          <input type="date" className="input !w-auto" aria-label="From date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          <span>to</span>
          <input type="date" className="input !w-auto" aria-label="To date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
        </div>}
        <div className="relative h-64 w-full">
          {(rev.loading || rev.error || emptyRev) && <p className="absolute inset-0 z-10 flex items-center justify-center text-center text-sm font-bold">{rev.loading ? "Loading…" : rev.error ? `Couldn't load sales: ${rev.error}` : "No sales in this period yet."}</p>}
          <ResponsiveContainer>
            <AreaChart data={revRows} margin={{ left: -10, right: 8, top: 8 }}>
              <CartesianGrid stroke="#20202020" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 600 }} stroke="#202020" />
              <YAxis tick={{ fontSize: 12, fontWeight: 600 }} stroke="#202020" tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)} />
              <Tooltip formatter={(v, n) => [n === "orders" ? Number(v) : formatINR(Number(v)), n === "orders" ? "Orders" : "Revenue"]} contentStyle={chartTip} />
              <Area type="monotone" dataKey="revenue" stroke="#202020" strokeWidth={2.5} fill="#C8F29A" animationDuration={600} />
              <Area type="monotone" dataKey="orders" stroke="#202020" strokeWidth={1.5} fill="#CDE6F7" animationDuration={600} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="card p-4">
        <h2 className="text-lg font-extrabold">Product-wise sales</h2>
        <p className="text-xs font-semibold text-text/60">Units sold and revenue for the selected period</p>
        {prods.loading ? <p className="py-6 text-center text-sm font-bold">Loading…</p>
          : prods.error ? <p className="py-6 text-center text-sm font-bold">Couldn't load: {prods.error}</p>
          : !prodRows.length ? <p className="py-6 text-center text-sm font-bold">No paid orders in this period yet.</p>
          : <>
            <div className="mt-3 h-64 w-full">
              <ResponsiveContainer>
                <BarChart data={prodRows} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid stroke="#20202020" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 600 }} stroke="#202020" interval={0} angle={-15} height={50} />
                  <YAxis tick={{ fontSize: 12, fontWeight: 600 }} stroke="#202020" />
                  <Tooltip formatter={(v, n) => [n === "Revenue" ? formatINR(Number(v)) : Number(v), n as string]} contentStyle={chartTip} />
                  <Bar dataKey="Units" fill="#C8F29A" stroke="#202020" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Revenue" fill="#CDE6F7" stroke="#202020" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-ink bg-leaf-light"><tr>{["Product", "Units sold", "Revenue", "Orders"].map((h) => <th key={h} className="px-3 py-2 font-extrabold">{h}</th>)}</tr></thead>
                <tbody>{(prods.data ?? []).map((p) => (
                  <tr key={p.product_name} className="border-b border-ink/20 last:border-0 hover:bg-mint">
                    <td className="px-3 py-2 font-bold">{p.product_name}</td><td className="px-3 py-2">{Number(p.units)}</td>
                    <td className="px-3 py-2 font-bold">{formatINR(Number(p.revenue))}</td><td className="px-3 py-2">{Number(p.orders)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          </>}
      </div>
    </div>);
}
