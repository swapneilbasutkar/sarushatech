import { FileText, MessageCircle, Phone } from "lucide-react";
import { CONTACT } from "@/data/site";
import { useSite } from "@/context/SiteContext";

export const waGeneral = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent("Hi Sarvesh, I'd like help with an IT requirement.")}`;

export const MobileBar = () => {
  const { openQuote } = useSite();
  const btn = "flex flex-1 items-center justify-center gap-1.5 rounded-full py-3 text-sm font-semibold active:scale-[0.98]";
  return (
    <div data-testid="mobile-tap-to-call-bar" className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-[#0B0F17]/10 bg-[#F4F3EF]/95 p-3 pr-20 backdrop-blur-xl lg:hidden">
      <a href={CONTACT.mobileHref} data-testid="mobile-call-button" className={`${btn} bg-[#E63946] text-white`}>
        <Phone className="h-4 w-4" /> Call
      </a>
      <a href={waGeneral} target="_blank" rel="noreferrer" data-testid="mobile-whatsapp-button" className={`${btn} bg-[#25D366] text-[#0B0F17]`}>
        <MessageCircle className="h-4 w-4" /> WhatsApp
      </a>
      <button onClick={() => openQuote()} data-testid="mobile-quote-button" className={`${btn} bg-[#0B0F17] text-white`}>
        <FileText className="h-4 w-4" /> Quote
      </button>
    </div>
  );
};
