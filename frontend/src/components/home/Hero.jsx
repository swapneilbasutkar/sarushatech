import { Link } from "react-router-dom";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowRight, MapPin, Phone, ShieldCheck, Wrench, BadgeCheck } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { CONTACT } from "@/data/site";

const LINES = ["Reliable IT", "infrastructure for", "modern businesses."];
const TRUST = [
  { icon: BadgeCheck, label: "Authorized Microsoft Partner" },
  { icon: ShieldCheck, label: "Cybersecurity Specialists" },
  { icon: Wrench, label: "Local On-site Support" },
];
const CHIPS = ["Servers", "Firewalls", "Surface", "Storage", "Networking", "Displays"];

const TiltImage = () => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [6, -6]), { stiffness: 120, damping: 14 });
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 14 });
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - r.left) / r.width - 0.5);
    y.set((e.clientY - r.top) / r.height - 0.5);
  };
  return (
    <div style={{ perspective: 1200 }} onMouseMove={move} onMouseLeave={() => { x.set(0); y.set(0); }}>
      <motion.div style={{ rotateX: rx, rotateY: ry }} className="grain relative overflow-hidden rounded-2xl bg-[#0B0F17] p-3 shadow-[0_40px_90px_-30px_rgba(11,15,23,0.55)]">
        <div className="relative overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_30%,#2a3346_0%,#0B0F17_70%)]">
          <img src="/img/hero-products.d34a634b.jpg" alt="Servers, firewalls, Microsoft Surface, network storage and interactive displays" className="aspect-[4/3] w-full object-cover" data-testid="hero-image" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1 pt-3">
          <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-300">
            <span className="status-dot h-2 w-2 rounded-full bg-emerald-400" /> In stock · Parklane showroom
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CHIPS.map((c) => <span key={c} className="rounded-full border border-white/15 px-2 py-0.5 font-mono text-[10px] text-zinc-300">{c}</span>)}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export const Hero = () => {
  const { openQuote } = useSite();
  return (
    <section data-testid="hero-section" className="relative overflow-hidden">
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="lg:col-span-7">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Enterprise IT Partner — Secunderabad</p>
          <h1 className="font-display mt-6 text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-6xl lg:text-[5.2rem]">
            {LINES.map((l, i) => (
              <span key={l} className={`hero-line ${i === 2 ? "text-[#E63946]" : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>{l}</span>
            ))}
          </h1>
          <p className="mt-7 max-w-xl text-base leading-relaxed text-[#3d4654] sm:text-lg">
            Servers, storage, firewalls, networking, Microsoft Surface and licensing — engineered, supplied and supported by a single trusted partner in Hyderabad.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link to="/products" data-testid="hero-explore-products-button" className="group flex items-center justify-center gap-2 rounded-full bg-[#0B0F17] px-6 py-3.5 font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#1c2433]">
              Explore Products <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <button onClick={() => openQuote()} data-testid="hero-request-quote-button" className="rounded-full bg-[#E63946] px-6 py-3.5 font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#C92A37]">
              Request a Quote
            </button>
            <a href={CONTACT.mobileHref} data-testid="hero-call-now-button" className="flex items-center justify-center gap-2 px-2 py-3 font-semibold text-[#0B0F17] underline-offset-4 hover:underline">
              <Phone className="h-4 w-4 text-[#E63946]" /> {CONTACT.mobile}
            </a>
          </div>
          <ul className="mt-10 flex flex-col gap-3 border-t border-[#0B0F17]/10 pt-6 sm:flex-row sm:flex-wrap sm:gap-x-7">
            {TRUST.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm font-medium"><Icon className="h-4 w-4 text-[#E63946]" />{label}</li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-sm text-[#556070]"><MapPin className="h-4 w-4" /> #1 SR Arcade, Parklane, Secunderabad — 500003</p>
        </div>
        <div className="lg:col-span-5 lg:pt-6"><TiltImage /></div>
      </div>
    </section>
  );
};
