import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSite } from "@/context/SiteContext";
import { QuoteForm } from "./QuoteForm";

export const QuoteDialog = () => {
  const { quote, closeQuote } = useSite();
  const key = JSON.stringify(quote.initial) + String(quote.open);
  return (
    <Dialog open={quote.open} onOpenChange={(o) => !o && closeQuote()}>
      <DialogContent data-testid="quote-dialog" data-lenis-prevent className="max-h-[92vh] overflow-y-auto border-[#0B0F17]/10 bg-[#F4F3EF] sm:max-w-2xl">
        <DialogHeader>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Request a quote</p>
          <DialogTitle className="font-display text-3xl font-bold tracking-tight">Tell us what you need.</DialogTitle>
          <DialogDescription className="text-[#3d4654]">We'll send the right products, pricing and timelines.</DialogDescription>
        </DialogHeader>
        <QuoteForm key={key} initial={quote.initial} idPrefix="quote-dialog-form" />
      </DialogContent>
    </Dialog>
  );
};
