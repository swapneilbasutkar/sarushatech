import { FileText, Phone } from "lucide-react";
import { CONTACT } from "@/data/site";
import { useSite } from "@/context/SiteContext";

export const MobileBar = () => {
  const { openQuote } = useSite();
  return (
    <div data-testid="mobile-tap-to-call-bar" className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-[#0B0F17]/10 bg-[#F4F3EF]/95 p-3 pr-20 backdrop-blur-xl lg:hidden">
      <a href={CONTACT.mobileHref} data-testid="mobile-call-button" className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#E63946] py-3 text-sm font-semibold text-white active:scale-[0.98]">
        <Phone className="h-4 w-4" /> Call now
      </a>
      <button onClick={() => openQuote()} data-testid="mobile-quote-button" className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0B0F17] py-3 text-sm font-semibold text-white active:scale-[0.98]">
        <FileText className="h-4 w-4" /> Get a quote
      </button>
    </div>
  );
};
