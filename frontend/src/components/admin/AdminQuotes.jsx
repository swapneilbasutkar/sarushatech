import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";

const STATUSES = ["New", "Contacted", "Closed"];
const TONE = { New: "bg-[#E63946] text-white", Contacted: "bg-amber-100 text-amber-900", Closed: "bg-zinc-200 text-zinc-700" };

export const AdminQuotes = ({ authed }) => {
  const [quotes, setQuotes] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await api.get("/admin/quotes", await authed());
        if (alive) setQuotes(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        if (alive) { setQuotes([]); toast.error(errorText(e, "Could not load quotes")); }
      }
    })();
    return () => { alive = false; };
  }, [authed]);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/admin/quotes/${id}`, { status }, await authed());
      setQuotes((qs) => qs.map((q) => (q.id === id ? { ...q, status } : q)));
      toast.success(`Marked as ${status}`);
    } catch (e) {
      toast.error(errorText(e, "Could not update"));
    }
  };

  if (!quotes) return <p className="py-10 text-[#556070]">Loading…</p>;
  if (!quotes.length) return <p data-testid="admin-quotes-empty" className="py-10 text-[#556070]">No quote requests yet.</p>;

  return (
    <div className="mt-4 space-y-3" data-testid="admin-quotes-list">
      {quotes.map((q) => (
        <div key={q.id} data-testid="admin-quote-row" className="grid gap-4 rounded-xl border border-[#0B0F17]/10 bg-white p-5 md:grid-cols-12">
          <div className="md:col-span-3">
            <p className="font-display text-lg font-semibold">{q.name}</p>
            <p className="text-sm text-[#556070]">{q.company || "—"}</p>
            <p className="mt-2 font-mono text-[11px] text-[#556070]">{new Date(q.created_at).toLocaleString("en-IN")} · {q.source === "chat" ? "Chat" : "Form"}</p>
          </div>
          <div className="text-sm md:col-span-3">
            <a href={`tel:${q.phone}`} className="block font-medium hover:text-[#E63946]">{q.phone}</a>
            <a href={`mailto:${q.email}`} className="block break-all text-[#556070] hover:text-[#E63946]">{q.email}</a>
            <p className="mt-1 font-mono text-[11px] text-[#556070]">Alert: {q.email_status} · Thank-you: {q.thanks_status || "—"}</p>
          </div>
          <div className="text-sm md:col-span-4">
            <p className="font-medium">{q.product || q.category || "General enquiry"}{q.quantity ? ` · ${q.quantity}` : ""}</p>
            {q.product && q.category && <p className="text-[#556070]">{q.category}</p>}
            {q.message && <p className="mt-1 whitespace-pre-line text-[#3d4654]">{q.message}</p>}
            {Array.isArray(q.chat_transcript) && q.chat_transcript.length > 0 && (
              <details className="mt-2" data-testid="admin-quote-transcript">
                <summary className="cursor-pointer text-xs font-semibold text-[#C92A37]">View chat ({q.chat_transcript.length} messages)</summary>
                <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto rounded-md bg-[#F4F3EF] p-3 text-xs" data-lenis-prevent>
                  {q.chat_transcript.map((t, i) => <p key={i}><strong>{t.role === "user" ? "Visitor" : "Assistant"}:</strong> {t.content}</p>)}
                </div>
              </details>
            )}
          </div>
          <div className="md:col-span-2 md:text-right">
            <select value={q.status} onChange={(e) => setStatus(q.id, e.target.value)} data-testid="admin-status-dropdown" className={`rounded-full px-3 py-1.5 text-sm font-semibold outline-none ${TONE[q.status]}`}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
};
