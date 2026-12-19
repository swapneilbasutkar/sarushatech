import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { Eyebrow, Reveal } from "@/components/site/Reveal";

const FEATURE = {
  servers: "lg:col-span-7 lg:row-span-2 min-h-[320px] lg:min-h-[520px]",
  firewalls: "lg:col-span-5 min-h-[250px]",
  networking: "lg:col-span-5 min-h-[250px]",
  "laptops-desktops": "lg:col-span-6 min-h-[260px]",
  "network-storage": "lg:col-span-6 min-h-[260px]",
};

const ImageCard = ({ c, n, cls }) => (
  <Link to={`/products#${c.id}`} data-testid={`category-card-${c.id}`} className={`group relative flex flex-col justify-end overflow-hidden rounded-xl bg-[#0B0F17] p-6 text-white ${cls}`}>
    <img src={c.image} alt={c.name} className="absolute inset-0 h-full w-full object-cover opacity-60 transition-[transform,opacity] duration-700 group-hover:scale-105 group-hover:opacity-75" />
    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/50 to-transparent" />
    <span className="absolute left-6 top-5 font-mono text-xs text-zinc-300">{String(n).padStart(2, "0")}</span>
    <ArrowUpRight className="absolute right-5 top-5 h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    <div className="relative">
      <h3 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{c.name}</h3>
      <p className="mt-1 text-sm text-zinc-300">{c.short}</p>
      <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-300">{(c.brands || []).slice(0, 4).join(" · ")}</p>
    </div>
  </Link>
);

const TextCard = ({ c, n }) => (
  <Link to={`/products#${c.id}`} data-testid={`category-card-${c.id}`} className="group flex min-h-[180px] flex-col justify-between rounded-xl border border-[#0B0F17]/10 bg-white p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#E63946] lg:col-span-3">
    <div className="flex items-center justify-between font-mono text-xs text-[#556070]">
      <span>{String(n).padStart(2, "0")}</span>
      <ArrowUpRight className="h-4 w-4 text-[#0B0F17] transition-colors group-hover:text-[#E63946]" />
    </div>
    <div>
      <h3 className="font-display text-xl font-semibold leading-tight tracking-tight">{c.name}</h3>
      <p className="mt-1 text-sm text-[#556070]">{c.short}</p>
    </div>
  </Link>
);

export const CategoryBento = () => {
  const { categories, loaded } = useSite();
  const featured = Object.keys(FEATURE).map((id) => categories.find((c) => c.id === id)).filter(Boolean);
  const rest = categories.filter((c) => !FEATURE[c.id]);
  const num = (c) => categories.indexOf(c) + 1;

  return (
    <section data-testid="category-bento" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Eyebrow>What we deliver</Eyebrow>
          <h2 className="font-display mt-3 max-w-2xl text-4xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-5xl">13 product segments, from data center to desktop.</h2>
        </div>
        <Link to="/products" data-testid="bento-all-products-link" className="flex items-center gap-2 font-semibold text-[#0B0F17] hover:text-[#E63946]">See every product <ArrowUpRight className="h-4 w-4" /></Link>
      </Reveal>
      {loaded && categories.length === 0 && (
        <p className="mt-10 text-[#556070]">Our product list is loading slowly. Call {"+91 93910 75707"} for anything you need.</p>
      )}
      <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {featured.map((c) => <ImageCard key={c.id} c={c} n={num(c)} cls={FEATURE[c.id]} />)}
        {rest.map((c) => <TextCard key={c.id} c={c} n={num(c)} />)}
      </div>
    </section>
  );
};
