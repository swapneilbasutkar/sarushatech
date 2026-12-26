import { useState } from "react";
import { toast } from "sonner";
import { ImagePlus, FileUp, Loader2 } from "lucide-react";
import { API, api, errorText, mediaUrl, modelSlug } from "@/lib/api";

const ModelRow = ({ c, m, authed, onSaved }) => {
  const slug = modelSlug(m);
  const [specs, setSpecs] = useState((m.specs || []).join("\n"));
  const [busy, setBusy] = useState("");

  const upload = async (kind, file) => {
    if (!file) return;
    const limit = kind === "photo" ? 5 : 15;
    if (file.size > limit * 1024 * 1024) return toast.error(`File is too large (max ${limit} MB)`);
    setBusy(kind);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { headers } = await authed();
      const res = await fetch(`${API}/admin/categories/${c.id}/models/${slug}/${kind}`, { method: "POST", headers, body: fd });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.detail || "Upload failed");
      toast.success(kind === "photo" ? "Photo uploaded" : "Spec sheet uploaded");
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  const saveSpecs = async () => {
    setBusy("specs");
    try {
      await api.put(`/admin/categories/${c.id}/models/${slug}/specs`, { specs: specs.split("\n") }, await authed());
      toast.success("Specifications saved");
      onSaved();
    } catch (e) {
      toast.error(errorText(e, "Could not save"));
    } finally {
      setBusy("");
    }
  };

  const fileBtn = "flex cursor-pointer items-center gap-1.5 rounded-full border border-[#0B0F17]/20 px-3 py-1.5 text-xs font-semibold hover:border-[#0B0F17]";
  return (
    <div className="grid gap-4 border-t border-[#0B0F17]/10 py-4 sm:grid-cols-[96px_1fr]" data-testid={`admin-model-${slug}`}>
      <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-md bg-[#F4F3EF]">
        {m.photo ? <img src={mediaUrl(m.photo)} alt={m.name} className="h-full w-full object-contain" /> : <span className="font-mono text-[10px] text-[#556070]">No photo</span>}
      </div>
      <div className="space-y-3">
        <p className="font-medium">{m.brand} {m.name}</p>
        <div className="flex flex-wrap gap-2">
          <label className={fileBtn} data-testid={`admin-upload-photo-${slug}`}>
            {busy === "photo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} {m.photo ? "Replace photo" : "Upload photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload("photo", e.target.files?.[0])} />
          </label>
          <label className={fileBtn} data-testid={`admin-upload-spec-${slug}`}>
            {busy === "spec" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />} {m.spec_pdf ? "Replace spec PDF" : "Upload spec PDF"}
            <input type="file" accept="application/pdf" className="hidden" onChange={(e) => upload("spec", e.target.files?.[0])} />
          </label>
          {m.spec_pdf && <a href={mediaUrl(m.spec_pdf)} target="_blank" rel="noreferrer" className="self-center text-xs text-[#C92A37] hover:underline">{m.spec_name || "View PDF"}</a>}
        </div>
        <textarea rows={3} value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder="Key specifications, one per line" data-testid={`admin-specs-${slug}`} className="w-full rounded-md border border-[#0B0F17]/15 bg-white px-3 py-2 text-sm outline-none focus:border-[#E63946]" />
        <button onClick={saveSpecs} disabled={busy === "specs"} data-testid={`admin-save-specs-${slug}`} className="rounded-full bg-[#0B0F17] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Save specs</button>
      </div>
    </div>
  );
};

export const ModelMedia = ({ c, authed, onSaved }) => (
  <div className="rounded-xl border border-[#0B0F17]/10 bg-white p-5" data-testid="admin-model-media">
    <p className="font-display text-lg font-semibold">Product pages: photos, specs & spec sheets</p>
    <p className="mt-1 text-sm text-[#556070]">Photos (JPG/PNG/WebP, max 5 MB) and spec sheets (PDF, max 15 MB) appear on each model's page.</p>
    <div className="mt-3">
      {(c.models || []).map((m) => <ModelRow key={`${c.id}-${modelSlug(m)}`} c={c} m={m} authed={authed} onSaved={onSaved} />)}
    </div>
  </div>
);
