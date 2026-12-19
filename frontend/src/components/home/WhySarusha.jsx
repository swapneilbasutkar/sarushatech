import { Mail, Phone, Building2 } from "lucide-react";
import { CONTACT, WHY } from "@/data/site";
import { Eyebrow, Reveal } from "@/components/site/Reveal";

const LINES = [
  { icon: Phone, label: "Mobile", value: CONTACT.mobile, href: CONTACT.mobileHref, id: "mobile" },
  { icon: Building2, label: "Office", value: CONTACT.office, href: CONTACT.officeHref, id: "office" },
  { icon: Mail, label: "Email", value: CONTACT.email, href: `mailto:${CONTACT.email}`, id: "email" },
];

export const WhySarusha = () => (
  <section id="why" data-testid="why-section" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
    <div className="grid gap-14 lg:grid-cols-12">
      <Reveal className="lg:col-span-5">
        <Eyebrow>Why Sarusha</Eyebrow>
        <h2 className="font-display mt-3 text-4xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-5xl">A single partner for your entire IT stack.</h2>
        <p className="mt-5 max-w-md text-[#3d4654]">From licensing Microsoft software to deploying enterprise firewalls and structured networks, we plan, supply, install and support — so you focus on your business.</p>
        <div className="mt-10 rounded-xl border border-[#0B0F17]/10 bg-white p-6">
          <p className="font-display text-xl font-semibold">Call for any IT requirement</p>
          <p className="mt-1 text-sm text-[#556070]">Product recommendations, quotes and licensing advice from our team.</p>
          <div className="mt-5 divide-y divide-[#0B0F17]/10">
            {LINES.map(({ icon: Icon, label, value, href, id }) => (
              <a key={id} href={href} data-testid={`why-contact-${id}`} className="group flex items-center justify-between py-3">
                <span className="flex items-center gap-3"><Icon className="h-4 w-4 text-[#E63946]" /><span className="font-mono text-xs uppercase tracking-[0.14em] text-[#556070]">{label}</span></span>
                <span className="font-medium group-hover:text-[#E63946]">{value}</span>
              </a>
            ))}
          </div>
        </div>
      </Reveal>
      <div className="grid gap-px self-start overflow-hidden rounded-xl border border-[#0B0F17]/10 bg-[#0B0F17]/10 sm:grid-cols-2 lg:col-span-7 lg:mt-24">
        {WHY.map((w, i) => (
          <Reveal key={w.title} delay={i * 0.06} className="bg-[#F4F3EF] p-7 sm:min-h-[220px]">
            <p className="font-mono text-sm text-[#E63946]">0{i + 1}</p>
            <h3 className="font-display mt-10 text-2xl font-semibold tracking-tight">{w.title}</h3>
            <p className="mt-2 text-[#3d4654]">{w.text}</p>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);
