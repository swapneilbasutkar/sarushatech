import { BRAND_GROUPS } from "@/data/site";
import { Eyebrow, Reveal } from "@/components/site/Reveal";

export const BrandGroups = () => (
  <section id="brands" data-testid="brands-section" className="grain relative bg-[#0B0F17] py-20 text-white lg:py-28">
    <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
      <Reveal className="lg:col-span-4">
        <Eyebrow light>Our partner network</Eyebrow>
        <h2 className="font-display mt-3 text-4xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-5xl">World-class brands, locally delivered.</h2>
        <p className="mt-5 max-w-sm text-zinc-300">We're authorised resellers and certified deployment partners for the industry's leading enterprise hardware and software vendors.</p>
      </Reveal>
      <div className="lg:col-span-8">
        {BRAND_GROUPS.map((g, i) => (
          <Reveal key={g.name} delay={i * 0.03} className="grid grid-cols-12 items-baseline gap-3 border-t border-white/10 py-5 last:border-b" data-testid={`brand-group-${g.name.toLowerCase()}`}>
            <p className="col-span-12 font-display text-xl font-semibold sm:col-span-3">{g.name}</p>
            <div className="col-span-10 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px] text-zinc-300 sm:col-span-8">
              {g.brands.map((b) => <span key={b} className="transition-colors hover:text-white">{b}</span>)}
            </div>
            <p className="col-span-2 text-right font-mono text-xs text-zinc-400 sm:col-span-1">{String(g.brands.length).padStart(2, "0")}</p>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);
