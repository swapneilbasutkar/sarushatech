import { Phone } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { CONTACT } from "@/data/site";

export const CtaBand = () => {
  const { openQuote } = useSite();
  return (
    <section data-testid="cta-band" className="grain relative overflow-hidden bg-[#E63946] text-white">
      <div className="relative mx-auto flex max-w-7xl flex-col gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-20">
        <div>
          <h2 className="font-display max-w-3xl text-4xl font-bold leading-[1] tracking-[-0.02em] sm:text-6xl">Ready to upgrade your IT infrastructure?</h2>
          <p className="mt-4 max-w-lg text-white/90">Tell us what you need — we'll send the right products, pricing and timelines.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button onClick={() => openQuote()} data-testid="cta-get-quote-button" className="rounded-full bg-[#0B0F17] px-7 py-3.5 font-semibold transition-[transform] duration-200 hover:-translate-y-px">Get a Quote</button>
          <a href={CONTACT.mobileHref} data-testid="cta-call-button" className="flex items-center justify-center gap-2 rounded-full border border-white/50 px-7 py-3.5 font-semibold transition-colors hover:bg-white hover:text-[#E63946]"><Phone className="h-4 w-4" /> Call Now</a>
        </div>
      </div>
    </section>
  );
};
