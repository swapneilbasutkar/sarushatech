import { useState } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";
import { useSite } from "@/context/SiteContext";
import { ModelMedia } from "./ModelMedia";

const toForm = (c) => ({
  name: c.name, short: c.short || "", description: c.description || "",
  brands: (c.brands || []).join(", "),
  delivers: (c.delivers || []).join("\n"),
  models: (c.models || []).map((m) => [m.brand, m.name, m.highlights].join(" | ")).join("\n"),
});

const parseModels = (text) =>
  text.split("\n").map((l) => l.split("|").map((p) => p.trim())).filter((p) => p[1] || p[0])
    .map(([brand = "", name = "", highlights = ""]) => (name ? { brand, name, highlights } : { brand: "", name: brand, highlights: "" }));

const cls = "w-full rounded-md border border-[#0B0F17]/15 bg-white px-3 py-2 text-sm outline-none focus:border-[#E63946]";

const Editor = ({ c, authed, onSaved }) => {
  const [f, setF] = useState(toForm(c));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/admin/categories/${c.id}`, {
        name: f.name, short: f.short, description: f.description,
        brands: f.brands.split(","), delivers: f.delivers.split("\n"), models: parseModels(f.models),
      }, await authed());
      toast.success("Saved — the website is updated");
      onSaved();
    } catch (e) {
      toast.error(errorText(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#0B0F17]/10 bg-white p-5" data-testid={`admin-editor-${c.id}`}>
      <label className="block text-sm font-medium">Name<input className={`${cls} mt-1`} value={f.name} onChange={set("name")} data-testid="admin-cat-name" /></label>
      <label className="block text-sm font-medium">Short line<input className={`${cls} mt-1`} value={f.short} onChange={set("short")} data-testid="admin-cat-short" /></label>
      <label className="block text-sm font-medium">Description<textarea rows={3} className={`${cls} mt-1`} value={f.description} onChange={set("description")} data-testid="admin-cat-description" /></label>
      <label className="block text-sm font-medium">Brands (comma separated)<input className={`${cls} mt-1`} value={f.brands} onChange={set("brands")} data-testid="admin-cat-brands" /></label>
      <label className="block text-sm font-medium">What we deliver (one per line)<textarea rows={3} className={`${cls} mt-1`} value={f.delivers} onChange={set("delivers")} data-testid="admin-cat-delivers" /></label>
      <label className="block text-sm font-medium">Example models — one per line: Brand | Model | Highlights
        <textarea rows={5} className={`${cls} mt-1 font-mono`} value={f.models} onChange={set("models")} data-testid="admin-cat-models" />
      </label>
      <button onClick={save} disabled={saving} data-testid="admin-cat-save" className="rounded-full bg-[#E63946] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C92A37] disabled:opacity-60">
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
};

export const AdminCatalog = ({ authed }) => {
  const { categories, refresh } = useSite();
  const [active, setActive] = useState(null);
  const current = categories.find((c) => c.id === (active || categories[0]?.id));

  return (
    <div className="mt-4 grid gap-6 md:grid-cols-12">
      <div className="space-y-1 md:col-span-4" data-testid="admin-category-list">
        {categories.map((c) => (
          <button key={c.id} onClick={() => setActive(c.id)} data-testid={`admin-cat-${c.id}`} className={`w-full rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${current?.id === c.id ? "bg-[#0B0F17] text-white" : "hover:bg-[#0B0F17]/5"}`}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="space-y-4 md:col-span-8">
        {current && <Editor key={current.id} c={current} authed={authed} onSaved={refresh} />}
        {current && <ModelMedia key={`media-${current.id}`} c={current} authed={authed} onSaved={refresh} />}
      </div>
    </div>
  );
};
