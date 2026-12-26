import { Building2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { CONTACT } from "@/data/site";
import { QuoteForm } from "@/components/site/QuoteForm";
import { waGeneral } from "@/components/site/MobileBar";

const ITEMS = [
  { icon: Phone, label: "Mobile", value: CONTACT.mobile, href: CONTACT.mobileHref, id: "mobile" },
  { icon: MessageCircle, label: "WhatsApp", value: `Chat with Sarvesh · ${CONTACT.mobile}`, href: waGeneral, id: "whatsapp" },
  { icon: Building2, label: "Office", value: CONTACT.office, href: CONTACT.officeHref, id: "office" },
  { icon: Mail, label: "Email", value: CONTACT.email, href: `mailto:${CONTACT.email}`, id: "email" },
  { icon: MapPin, label: "Showroom", value: CONTACT.address, href: CONTACT.mapHref, id: "address" },
];

export default function Contact() {
  return (
    <div data-testid="contact-page" className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
      <div className="lg:col-span-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Contact & quotes</p>
        <h1 className="font-display mt-4 text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-6xl">Tell us what you need.</h1>
        <p className="mt-5 text-[#3d4654]">Send a request and we'll reply with the right products, pricing and timelines. Prefer to talk? You'll reach our director directly.</p>
        <a href={waGeneral} target="_blank" rel="noreferrer" data-testid="contact-whatsapp-button" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 font-semibold text-[#0B0F17] transition-transform hover:-translate-y-px">
          <MessageCircle className="h-5 w-5" /> Chat on WhatsApp
        </a>
        <div className="mt-10 divide-y divide-[#0B0F17]/10 border-y border-[#0B0F17]/10">
          {ITEMS.map(({ icon: Icon, label, value, href, id }) => (
            <a key={id} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" data-testid={`contact-${id}-link`} className="group flex items-start gap-4 py-4">
              <Icon className="mt-1 h-5 w-5 shrink-0 text-[#E63946]" />
              <span>
                <span className="block font-mono text-xs uppercase tracking-[0.14em] text-[#556070]">{label}</span>
                <span className="mt-0.5 block font-medium group-hover:text-[#E63946]">{value}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-[#0B0F17]/10 bg-white p-6 sm:p-8 lg:col-span-7">
        <p className="font-display mb-6 text-2xl font-semibold">Request a quote</p>
        <QuoteForm idPrefix="quote-form" />
      </div>
    </div>
  );
}
