import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { scrollToId } from "@/lib/api";
import { CategorySection } from "@/components/products/CategorySection";

const filterCatalog = (categories, q) => {
  const s = q.trim().toLowerCase();
  if (!s) return categories;
  return categories
    .map((c) => {
      const catHit = [c.name, c.short, c.description, ...(c.brands || [])].join(" ").toLowerCase().includes(s);
      const models = (c.models || []).filter((m) => `${m.brand} ${m.name} ${m.highlights}`.toLowerCase().includes(s));
      return catHit ? c : models.length ? { ...c, models } : null;
    })
    .filter(Boolean);
};

export default function Products() {
  const { categories, loaded } = useSite();
  const [q, setQ] = useState("");
  const list = useMemo(() => filterCatalog(categories, q), [categories, q]);

  return (
    <div data-testid="products-page">
      <section className="border-b border-[#0B0F17]/10">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 lg:px-8 lg:pt-20">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Product portfolio</p>
          <h1 className="font-display mt-4 max-w-3xl text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-6xl">Everything your business runs on.</h1>
          <p className="mt-5 max-w-2xl text-[#3d4654] sm:text-lg">Genuine products from leading global brands, with installation, configuration and AMC support. Pick a category or search for a brand or model.</p>
          <div className="relative mt-8 max-w-xl">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#556070]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} data-testid="products-search-input" placeholder="Search e.g. firewall, Dell, Synology, UPS" className="w-full rounded-full border border-[#0B0F17]/15 bg-white py-3.5 pl-12 pr-12 text-base outline-none focus:border-[#E63946] focus:ring-2 focus:ring-[#E63946]/15" />
            {q && <button onClick={() => setQ("")} data-testid="products-search-clear" aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 hover:bg-[#0B0F17]/5"><X className="h-4 w-4" /></button>}
          </div>
          {q && <p className="mt-3 font-mono text-xs text-[#556070]" data-testid="products-search-count">{list.length} categor{list.length === 1 ? "y" : "ies"} match "{q}"</p>}
        </div>
      </section>

      <div className="sticky top-[72px] z-30 border-b border-[#0B0F17]/10 bg-[#F4F3EF]/95 backdrop-blur-xl lg:hidden">
        <div data-lenis-prevent className="flex gap-2 overflow-x-auto px-4 py-3" data-testid="products-mobile-category-menu">
          {list.map((c) => (
            <button key={c.id} onClick={() => scrollToId(c.id)} className="shrink-0 rounded-full border border-[#0B0F17]/15 bg-white px-3.5 py-1.5 text-sm font-medium">{c.name}</button>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="hidden lg:col-span-3 lg:block">
          <nav className="sticky top-24 space-y-0.5" data-testid="products-category-menu">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-[#556070]">Categories</p>
            {list.map((c) => (
              <button key={c.id} onClick={() => scrollToId(c.id)} data-testid={`category-menu-${c.id}`} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-[#0B0F17] hover:text-white">
                {c.name}<span className="font-mono text-[11px] opacity-60">{(c.models || []).length}</span>
              </button>
            ))}
          </nav>
        </aside>
        <div className="space-y-6 lg:col-span-9">
          {loaded && list.length === 0 && (
            <div data-testid="products-empty" className="rounded-xl border border-dashed border-[#0B0F17]/20 p-10 text-center">
              <p className="font-display text-2xl font-semibold">Nothing matches that yet.</p>
              <p className="mt-2 text-[#556070]">We can source almost any enterprise IT product — ask us for a quote or call +91 93910 75707.</p>
            </div>
          )}
          {list.map((c) => <CategorySection key={c.id} c={c} n={categories.findIndex((x) => x.id === c.id) + 1} />)}
          <div className="rounded-xl bg-[#0B0F17] p-8 text-white sm:p-10">
            <p className="font-display text-3xl font-bold tracking-tight">Don't see what you're looking for?</p>
            <p className="mt-2 text-zinc-300">We can source any enterprise IT product. Tell us what you need.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
