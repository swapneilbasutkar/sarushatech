import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { CONTACT } from "@/data/site";
import { Eyebrow, Reveal } from "@/components/site/Reveal";

export const Showroom = () => (
  <section id="showroom" data-testid="showroom-section" className="border-t border-[#0B0F17]/10 bg-[#EAE8E2] py-20 lg:py-28">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow>Visit us</Eyebrow>
          <h2 className="font-display mt-3 text-4xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-5xl">Our store & showroom.</h2>
          <p className="mt-4 max-w-lg text-[#3d4654]">Walk in to see live demos of laptops, networking gear, firewalls and accessories from our trusted brand partners.</p>
        </div>
        <div className="space-y-3 lg:col-span-5">
          <a href={CONTACT.mapHref} target="_blank" rel="noreferrer" data-testid="showroom-map-link" className="group flex items-start gap-3 rounded-xl bg-white p-4 transition-colors hover:bg-[#0B0F17] hover:text-white">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
            <span className="flex-1 text-sm font-medium">{CONTACT.address}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" />
          </a>
          <a href={`mailto:${CONTACT.email}`} className="flex items-center gap-3 px-4 text-sm font-medium hover:text-[#E63946]"><Mail className="h-4 w-4 text-[#E63946]" /> {CONTACT.email}</a>
        </div>
      </Reveal>
      <div className="mt-12 grid gap-4 md:grid-cols-12">
        <figure className="md:col-span-7">
          <div className="overflow-hidden rounded-xl bg-[#0B0F17]"><img src="/img/store-front.f7178773.webp" alt="Sarusha Technologies storefront in Parklane, Secunderabad" className="aspect-[4/3] w-full object-cover" data-testid="showroom-storefront-image" /></div>
          <figcaption className="mt-2 font-mono text-xs text-[#556070]">Storefront — Parklane, Secunderabad</figcaption>
        </figure>
        <figure className="md:col-span-5 md:mt-20">
          <div className="overflow-hidden rounded-xl bg-[#0B0F17]"><img src="/img/store-interior.86256ca4.webp" alt="Sarusha Technologies showroom interior" className="aspect-[4/3] w-full object-cover md:aspect-[4/5]" data-testid="showroom-interior-image" /></div>
          <figcaption className="mt-2 font-mono text-xs text-[#556070]">Showroom — product display & demo area</figcaption>
        </figure>
      </div>
    </div>
  </section>
);
