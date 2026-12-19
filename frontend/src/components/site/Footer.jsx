import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { CONTACT } from "@/data/site";
import { useSite } from "@/context/SiteContext";

export const Footer = () => {
  const { categories } = useSite();
  return (
    <footer data-testid="site-footer" className="bg-[#0B0F17] pb-28 pt-16 text-zinc-300 lg:pb-12">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-zinc-400">
            Servers, storage, firewalls, networking, Microsoft Surface and licensing — supplied and supported by a single trusted partner in Hyderabad.
          </p>
        </div>
        <div className="lg:col-span-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">Products</p>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {categories.slice(0, 10).map((c) => (
              <li key={c.id}><Link to={`/products#${c.id}`} className="transition-colors hover:text-white">{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div className="space-y-2 text-sm lg:col-span-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">Reach us</p>
          <a href={CONTACT.mobileHref} className="block pt-2 text-white hover:text-[#FF6B76]" data-testid="footer-mobile">Mobile · {CONTACT.mobile}</a>
          <a href={CONTACT.officeHref} className="block hover:text-white" data-testid="footer-office">Office · {CONTACT.office}</a>
          <a href={`mailto:${CONTACT.email}`} className="block hover:text-white" data-testid="footer-email">{CONTACT.email}</a>
          <a href={CONTACT.mapHref} target="_blank" rel="noreferrer" className="block pt-2 text-zinc-400 hover:text-white">{CONTACT.address}</a>
        </div>
      </div>
      <div className="mx-auto mt-14 flex max-w-7xl flex-col justify-between gap-3 border-t border-white/10 px-4 pt-6 text-xs text-zinc-400 sm:flex-row sm:px-6 lg:px-8">
        <span>© 2026 Sarusha Technologies. All rights reserved.</span>
        <Link to="/admin" data-testid="footer-admin-link" className="hover:text-white">Team login</Link>
      </div>
    </footer>
  );
};
