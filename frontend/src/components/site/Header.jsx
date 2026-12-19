import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, Phone, X } from "lucide-react";
import { Logo } from "./Logo";
import { useSite } from "@/context/SiteContext";
import { CONTACT } from "@/data/site";

const LINKS = [
  { to: "/products", label: "Products" },
  { to: "/#brands", label: "Brands" },
  { to: "/#why", label: "Why Sarusha" },
  { to: "/#showroom", label: "Showroom" },
  { to: "/contact", label: "Contact" },
];

export const Header = () => {
  const { openQuote } = useSite();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname, location.hash]);

  return (
    <header data-testid="main-header-nav" className="fixed inset-x-0 top-0 z-50 border-b border-[rgba(11,15,23,0.08)] bg-[#F4F3EF]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" data-testid="header-logo-link" aria-label="Sarusha Technologies home"><Logo /></Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              data-testid={`nav-link-${l.label.toLowerCase().replace(/\s+/g, "-")}`}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-[#0B0F17]/80 transition-colors duration-200 hover:bg-[#0B0F17]/5 hover:text-[#0B0F17]"
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a href={CONTACT.mobileHref} data-testid="header-phone-link" className="hidden items-center gap-2 rounded-full border border-[#0B0F17]/15 px-3.5 py-2 text-sm font-medium transition-colors hover:border-[#0B0F17]/40 md:flex">
            <Phone className="h-3.5 w-3.5 text-[#E63946]" /> {CONTACT.mobile}
          </a>
          <button onClick={() => openQuote()} data-testid="header-quote-button" className="hidden rounded-full bg-[#0B0F17] px-4 py-2 text-sm font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#E63946] active:scale-[0.98] sm:block">
            Request a Quote
          </button>
          <button onClick={() => setOpen((o) => !o)} data-testid="mobile-menu-toggle" aria-label="Menu" className="rounded-full p-2 hover:bg-[#0B0F17]/5 lg:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div data-testid="mobile-menu" className="border-t border-[#0B0F17]/10 bg-[#F4F3EF] px-4 pb-6 pt-2 lg:hidden">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="font-display block border-b border-[#0B0F17]/10 py-3.5 text-2xl font-semibold" data-testid={`mobile-nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`}>
              {l.label}
            </Link>
          ))}
          <button onClick={() => { setOpen(false); openQuote(); }} data-testid="mobile-menu-quote" className="mt-5 w-full rounded-full bg-[#E63946] py-3.5 font-semibold text-white">
            Request a Quote
          </button>
        </div>
      )}
    </header>
  );
};
