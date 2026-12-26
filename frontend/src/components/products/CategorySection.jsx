import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Phone } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { mediaUrl, modelSlug } from "@/lib/api";
import { CONTACT } from "@/data/site";

const ModelCard = ({ m, c }) => {
  const { openQuote } = useSite();
  const slug = `${c.id}-${m.name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div data-testid={`product-item-${slug}`} className="group flex flex-col justify-between rounded-lg border border-[#0B0F17]/10 bg-[#F4F3EF] p-4 transition-[border-color,background-color] duration-200 hover:border-[#0B0F17]/30 hover:bg-white">
      <div>
        {m.photo && <img src={mediaUrl(m.photo)} alt={m.name} loading="lazy" className="mb-3 aspect-[4/3] w-full rounded-md bg-white object-contain p-2" />}
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C92A37]">{m.brand}</p>
        <Link to={`/products/${c.id}/${modelSlug(m)}`} data-testid={`product-link-${slug}`} className="font-display mt-1 block text-lg font-semibold leading-snug hover:text-[#C92A37]">{m.name}</Link>
        {m.highlights && <p className="mt-1 text-sm text-[#556070]">{m.highlights}</p>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
      <button
        onClick={() => openQuote({ category: c.name, product: `${m.brand} ${m.name}`.trim() })}
        data-testid={`product-quote-btn-${slug}`}
        className="rounded-full border border-[#0B0F17] px-3.5 py-1.5 text-sm font-semibold transition-colors hover:bg-[#0B0F17] hover:text-white"
      >
        Ask for a quote
      </button>
      <Link to={`/products/${c.id}/${modelSlug(m)}`} data-testid={`product-details-btn-${slug}`} className="flex items-center gap-1 text-sm font-semibold hover:text-[#C92A37]">
        Details{m.spec_pdf ? " & spec sheet" : ""} <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
      </div>
    </div>
  );
};

export const CategorySection = ({ c, n }) => {
  const { openQuote } = useSite();
  return (
    <section id={c.id} data-testid={`category-section-${c.id}`} className="scroll-mt-28 rounded-xl border border-[#0B0F17]/10 bg-white p-5 sm:p-8">
      <div className="grid gap-6 md:grid-cols-12">
        <div className="md:col-span-7">
          <p className="font-mono text-xs text-[#556070]">{String(n).padStart(2, "0")} / 13</p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{c.name}</h2>
          <p className="mt-3 text-[#3d4654]">{c.description}</p>
          <div className="mt-5 flex flex-wrap gap-2" data-testid={`category-brands-${c.id}`}>
            {(c.brands || []).map((b) => <span key={b} className="rounded-full bg-[#0B0F17] px-3 py-1 text-sm font-medium text-white">{b}</span>)}
          </div>
        </div>
        <div className="md:col-span-5">
          {c.image ? (
            <div className="overflow-hidden rounded-lg bg-[#0B0F17]"><img src={c.image} alt={c.name} loading="lazy" className="aspect-[16/10] w-full object-cover opacity-90" /></div>
          ) : null}
          <ul className={`space-y-2 ${c.image ? "mt-4" : "md:mt-8"}`}>
            {(c.delivers || []).map((d) => <li key={d} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />{d}</li>)}
          </ul>
        </div>
      </div>
      <div className="mt-8 flex items-center justify-between border-t border-[#0B0F17]/10 pt-5">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#556070]">Example models</p>
        <div className="flex items-center gap-4">
          <a href={CONTACT.mobileHref} className="hidden items-center gap-1.5 text-sm font-medium hover:text-[#E63946] sm:flex"><Phone className="h-3.5 w-3.5" /> Enquire</a>
          <button onClick={() => openQuote({ category: c.name })} data-testid={`category-quote-btn-${c.id}`} className="text-sm font-semibold text-[#C92A37] hover:underline">Quote for this category</button>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(c.models || []).map((m) => <ModelCard key={m.name} m={m} c={c} />)}
      </div>
    </section>
  );
};
