import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";

const Stat = ({ label, value, id }) => (
  <div className="rounded-xl border border-[#0B0F17]/10 bg-white p-5">
    <p className="font-display text-4xl font-bold" data-testid={`insight-${id}`}>{value}</p>
    <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-[#556070]">{label}</p>
  </div>
);

const Bars = ({ title, rows, testid }) => {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded-xl border border-[#0B0F17]/10 bg-white p-5" data-testid={testid}>
      <p className="font-display text-lg font-semibold">{title}</p>
      {rows.length === 0 && <p className="mt-3 text-sm text-[#556070]">Not enough questions yet.</p>}
      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.name || r.question}>
            <div className="flex justify-between gap-3 text-sm"><span>{r.name || r.question}</span><span className="font-mono text-[#556070]">{r.count}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-[#0B0F17]/5"><div className="h-1.5 rounded-full bg-[#E63946]" style={{ width: `${(r.count / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const AdminInsights = ({ authed }) => {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await api.get("/admin/chat-insights", await authed());
        if (alive) setData(res.data || {});
      } catch (e) {
        if (alive) { setData({}); toast.error(errorText(e, "Could not load chat insights")); }
      }
    })();
    return () => { alive = false; };
  }, [authed]);

  if (!data) return <p className="py-10 text-[#556070]">Loading…</p>;
  const recent = Array.isArray(data.recent) ? data.recent : [];

  return (
    <div className="mt-4 space-y-4" data-testid="admin-insights">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat id="questions" label="Questions asked" value={data.total_questions ?? 0} />
        <Stat id="conversations" label="Conversations" value={data.conversations ?? 0} />
        <Stat id="week" label="Last 7 days" value={data.last_7_days ?? 0} />
        <Stat id="chat-quotes" label="Quotes from chat" value={data.chat_quotes ?? 0} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Bars title="Most asked-about products" rows={data.topics || []} testid="insights-topics" />
        <Bars title="Most asked-about brands" rows={data.brands || []} testid="insights-brands" />
        <Bars title="Repeated questions" rows={data.repeated || []} testid="insights-repeated" />
      </div>
      <div className="rounded-xl border border-[#0B0F17]/10 bg-white p-5" data-testid="insights-recent">
        <p className="font-display text-lg font-semibold">Latest questions</p>
        {recent.length === 0 && <p className="mt-3 text-sm text-[#556070]">No chat questions yet.</p>}
        <ul className="mt-3 divide-y divide-[#0B0F17]/10">
          {recent.map((r, i) => (
            <li key={i} className="flex flex-col justify-between gap-1 py-2.5 text-sm sm:flex-row sm:gap-4">
              <span>{r.question}</span>
              <span className="shrink-0 font-mono text-[11px] text-[#556070]">{new Date(r.created_at).toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
