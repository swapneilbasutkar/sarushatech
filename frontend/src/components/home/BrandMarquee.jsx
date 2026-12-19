import Marquee from "react-fast-marquee";
import { MARQUEE_BRANDS } from "@/data/site";

export const BrandMarquee = () => (
  <section data-testid="brand-marquee-container" className="border-b border-[#0B0F17]/10 py-7">
    <p className="mx-auto mb-4 max-w-7xl px-4 font-mono text-xs uppercase tracking-[0.2em] text-[#556070] sm:px-6 lg:px-8">Trusted brands we deliver</p>
    <Marquee speed={28} gradient gradientColor="#F4F3EF" gradientWidth={60} autoFill>
      {MARQUEE_BRANDS.map((b) => (
        <span key={b} className="font-display mx-6 flex items-center gap-6 text-2xl font-semibold tracking-tight text-[#0B0F17]/75 sm:text-3xl">
          {b}<span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
        </span>
      ))}
    </Marquee>
  </section>
);
