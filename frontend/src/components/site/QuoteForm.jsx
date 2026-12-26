import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { api, errorText } from "@/lib/api";
import { useSite } from "@/context/SiteContext";
import { CONTACT } from "@/data/site";

const EMPTY = { name: "", company: "", phone: "", email: "", category: "", product: "", quantity: "", message: "" };

const Field = ({ label, children, full }) => (
  <label className={`block ${full ? "sm:col-span-2" : ""}`}>
    <span className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#556070]">{label}</span>
    {children}
  </label>
);

const inputCls = "w-full rounded-md border border-[#0B0F17]/15 bg-white px-3 py-2.5 text-[15px] text-[#0B0F17] outline-none transition-[border-color,box-shadow] placeholder:text-[#8A93A0] focus:border-[#E63946] focus:ring-2 focus:ring-[#E63946]/15";

const SAVED = "sarusha_contact";
const savedContact = () => {
  try { return JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { return {}; }
};

export const QuoteForm = ({ initial = {}, source = "form", compact = false, onDone, idPrefix = "quote-form", extra = {} }) => {
  const { categories } = useSite();
  const [form, setForm] = useState(() => ({ ...EMPTY, ...savedContact(), ...initial }));
  const [state, setState] = useState({ loading: false, error: "", done: false });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ loading: true, error: "", done: false });
    try {
      await api.post("/quotes", { ...form, source, ...extra });
      localStorage.setItem(SAVED, JSON.stringify({ name: form.name, company: form.company, phone: form.phone, email: form.email }));
      setState({ loading: false, error: "", done: true });
      onDone?.();
    } catch (err) {
      const detail = err?.response?.status === 422 ? "Please check your name, phone and email." : errorText(err);
      setState({ loading: false, error: detail, done: false });
    }
  };

  if (state.done) {
    return (
      <div data-testid={`${idPrefix}-success`} className="rounded-md border border-emerald-600/20 bg-emerald-50 p-5 text-[#0B0F17]">
        <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        <p className="font-display mt-3 text-xl font-semibold">Thanks, {form.name.split(" ")[0]}. We've got it.</p>
        <p className="mt-1 text-sm text-[#3d4654]">Our team will reply with options and pricing, usually within one working day. Need it sooner? Call {CONTACT.mobile}.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} data-testid={idPrefix} className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2"}`}>
      <Field label="Your name *"><input required minLength={2} value={form.name} onChange={set("name")} className={inputCls} data-testid={`${idPrefix}-name-input`} placeholder="Full name" /></Field>
      {!compact && <Field label="Company"><input value={form.company} onChange={set("company")} className={inputCls} data-testid={`${idPrefix}-company-input`} placeholder="Company or school" /></Field>}
      <Field label="Phone *"><input required minLength={7} type="tel" value={form.phone} onChange={set("phone")} className={inputCls} data-testid={`${idPrefix}-phone-input`} placeholder="+91" /></Field>
      <Field label="Email *"><input required type="email" value={form.email} onChange={set("email")} className={inputCls} data-testid={`${idPrefix}-email-input`} placeholder="you@company.com" /></Field>
      <Field label="Product category">
        <select value={form.category} onChange={set("category")} className={inputCls} data-testid={`${idPrefix}-category-select`}>
          <option value="">Not sure / multiple</option>
          {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Product or model"><input value={form.product} onChange={set("product")} className={inputCls} data-testid={`${idPrefix}-product-input`} placeholder="e.g. Sophos XGS 2100" /></Field>
      <Field label="Quantity"><input value={form.quantity} onChange={set("quantity")} className={inputCls} data-testid={`${idPrefix}-quantity-input`} placeholder="e.g. 10 units" /></Field>
      <Field label="What do you need?" full>
        <textarea rows={compact ? 2 : 4} value={form.message} onChange={set("message")} className={inputCls} data-testid={`${idPrefix}-message-input`} placeholder="Users, sites, timelines — anything that helps us size it right." />
      </Field>
      {state.error && <p data-testid={`${idPrefix}-error`} className="text-sm text-[#C92A37] sm:col-span-2">{state.error}</p>}
      <button type="submit" disabled={state.loading} data-testid={`${idPrefix}-submit-button`} className="flex items-center justify-center gap-2 rounded-full bg-[#E63946] px-6 py-3 font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#C92A37] active:scale-[0.98] disabled:opacity-70 sm:col-span-2">
        {state.loading && <Loader2 className="h-4 w-4 animate-spin" />} Send quote request
      </button>
    </form>
  );
};
