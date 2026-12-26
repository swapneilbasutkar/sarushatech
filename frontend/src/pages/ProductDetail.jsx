import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, Download, FileText, MessageCircle, Phone } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { mediaUrl, modelSlug } from "@/lib/api";
import { CONTACT } from "@/data/site";

const waFor = (title) =>
  `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(`Hi Sarvesh, I'm interested in the ${title}. Can you share price and availability?`)}`;

const Photo = ({ m, c }) => {
  const src = mediaUrl(m.photo) || c.image;
  return (
    <div className="relative overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_35%,#2a3346_0%,#0B0F17_72%)]" data-testid="product-detail-photo">
      {src ? (
        <img src={src} alt={`${m.brand} ${m.name}`} className={`aspect-[4/3] w-full ${m.photo ? "bg-white object-contain p-6" : "object-cover opacity-80"}`} />
      ) : (
        <div className="grid aspect-[4/3] place-items-center p-8 text-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B76]">{m.brand}</p>
            <p className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">{m.name}</p>
          </div>
        </div>
      )}
      {!m.photo && src && <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[10px] text-zinc-200">Category photo</span>}
    </div>
  );
};

export default function ProductDetail() {
  const { catId, slug } = useParams();
  const { categories, loaded, openQuote } = useSite();
  const c = categories.find((x) => x.id === catId);
  const m = c?.models?.find((x) => modelSlug(x) === slug);

  if (!loaded) return <div className="min-h-[60vh]" />;
  if (!c || !m) {
    return (
      <div data-testid="product-not-found" className="mx-auto max-w-3xl px-4 py-24 text-center">
        <p className="font-display text-3xl font-bold">We couldn't find that product.</p>
        <Link to="/products" className="mt-4 inline-block font-semibold text-[#C92A37] hover:underline">Browse all products</Link>
      </div>
    );
  }

  const title = `${m.brand} ${m.name}`.trim();
  const others = c.models.filter((x) => x !== m);
  const specs = Array.isArray(m.specs) ? m.specs : [];

  return (
    <div data-testid="product-detail-page" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <Link to={`/products#${c.id}`} data-testid="product-detail-back" className="inline-flex items-center gap-2 text-sm font-medium text-[#556070] hover:text-[#0B0F17]">
        <ArrowLeft className="h-4 w-4" /> {c.name}
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6"><Photo m={m} c={c} /></div>
        <div className="lg:col-span-6">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">{m.brand}</p>
          <h1 className="font-display mt-2 text-4xl font-extrabold leading-[1] tracking-[-0.02em] sm:text-5xl" data-testid="product-detail-title">{m.name}</h1>
          {m.highlights && <p className="mt-4 text-lg text-[#3d4654]">{m.highlights}</p>}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button onClick={() => openQuote({ category: c.name, product: title })} data-testid="product-detail-quote" className="rounded-full bg-[#E63946] px-6 py-3 font-semibold text-white transition-[transform,background-color] hover:-translate-y-px hover:bg-[#C92A37]">Ask for a quote</button>
            <a href={waFor(title)} target="_blank" rel="noreferrer" data-testid="product-detail-whatsapp" className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 font-semibold text-[#0B0F17] transition-transform hover:-translate-y-px"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
            <a href={CONTACT.mobileHref} className="flex items-center justify-center gap-2 rounded-full border border-[#0B0F17]/20 px-6 py-3 font-semibold hover:border-[#0B0F17]"><Phone className="h-4 w-4" /> Call</a>
          </div>
          <div className="mt-8 rounded-xl border border-[#0B0F17]/10 bg-white p-5">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-[#E63946]" />
              <p className="font-display text-lg font-semibold">Spec sheet</p>
            </div>
            {m.spec_pdf ? (
              <a href={mediaUrl(m.spec_pdf)} target="_blank" rel="noreferrer" download data-testid="product-detail-spec-download" className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#0B0F17] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1c2433]">
                <Download className="h-4 w-4" /> Download PDF{m.spec_name ? ` · ${m.spec_name}` : ""}
              </a>
            ) : (
              <>
                <p className="mt-2 text-sm text-[#556070]">The full spec sheet for this model is available on request.</p>
                <button onClick={() => openQuote({ category: c.name, product: title, message: "Please send me the spec sheet for this model." })} data-testid="product-detail-spec-request" className="mt-3 text-sm font-semibold text-[#C92A37] hover:underline">Request the spec sheet</button>
              </>
            )}
          </div>
          <div className="mt-8">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#556070]">{specs.length ? "Key specifications" : "What Sarusha includes"}</p>
            <ul className="mt-3 divide-y divide-[#0B0F17]/10 border-y border-[#0B0F17]/10" data-testid="product-detail-specs">
              {(specs.length ? specs : c.delivers || []).map((s) => (
                <li key={s} className="flex items-start gap-3 py-3 text-[15px]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E63946]" />{s}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-[#556070]">Configurations vary — we'll confirm exact specs and availability in your quote.</p>
          </div>
        </div>
      </div>
      {others.length > 0 && (
        <section className="mt-16 border-t border-[#0B0F17]/10 pt-10">
          <p className="font-display text-2xl font-bold">More in {c.name}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((o) => (
              <Link key={o.name} to={`/products/${c.id}/${modelSlug(o)}`} data-testid={`related-${modelSlug(o)}`} className="group rounded-lg border border-[#0B0F17]/10 bg-white p-4 transition-colors hover:border-[#E63946]">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C92A37]">{o.brand}</p>
                <p className="font-display mt-1 flex items-start justify-between gap-2 text-lg font-semibold leading-snug">{o.name}<ArrowUpRight className="h-4 w-4 shrink-0" /></p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
