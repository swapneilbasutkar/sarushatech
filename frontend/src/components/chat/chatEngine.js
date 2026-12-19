import { BRAND_GROUPS, CONTACT } from "@/data/site";

// Guided replies built from the live catalog. Swap getReply for an AI call later; the message shape stays the same.
const MENU = [
  { label: "What products do you offer?", intent: "products" },
  { label: "Which brands?", intent: "brands" },
  { label: "Get a quote", intent: "quote" },
  { label: "Visit the store", intent: "store" },
  { label: "Talk to a person", intent: "human" },
];

export const welcome = () => ({
  from: "bot",
  text: "Hi, I'm the Sarusha assistant. I can show you what we supply, which brands we carry, or get you a quote. What would you like to do?",
  actions: MENU,
});

const byIntent = (intent, catalog) => {
  if (intent === "menu") return { text: "Sure — pick one:", actions: MENU };
  if (intent === "products") {
    return {
      text: `We supply ${catalog.length} product categories. Tap one to see brands and example models:`,
      actions: catalog.map((c) => ({ label: c.name, intent: `cat:${c.id}` })),
    };
  }
  if (intent === "brands") {
    return {
      text: "Our partner network, by type:",
      list: BRAND_GROUPS.map((g) => ({ title: g.name, sub: g.brands.join(", ") })),
      actions: [{ label: "See products", intent: "products" }, { label: "Get a quote", intent: "quote" }],
    };
  }
  if (intent === "quote") return { text: "Happy to help. Fill this in and our team will reply with options and pricing:", quote: {} };
  if (intent === "store") {
    return {
      text: `Walk in for live demos at our showroom: ${CONTACT.address}.`,
      links: [{ label: "Open in Google Maps", href: CONTACT.mapHref }, { label: `Call ${CONTACT.mobile}`, href: CONTACT.mobileHref }],
      actions: [{ label: "Back to menu", intent: "menu" }],
    };
  }
  if (intent === "human") {
    return {
      text: "You'll speak directly with our director — no call queue.",
      links: [
        { label: `Mobile ${CONTACT.mobile}`, href: CONTACT.mobileHref },
        { label: `Office ${CONTACT.office}`, href: CONTACT.officeHref },
        { label: `Email ${CONTACT.email}`, href: `mailto:${CONTACT.email}` },
      ],
      actions: [{ label: "Back to menu", intent: "menu" }],
    };
  }
  if (intent.startsWith("cat:")) {
    const c = catalog.find((x) => x.id === intent.slice(4));
    if (!c) return null;
    return {
      text: `${c.name}: ${c.description}\n\nBrands: ${c.brands.join(", ")}.`,
      list: (c.models || []).map((m) => ({ title: `${m.brand} ${m.name}`.trim(), sub: m.highlights })),
      actions: [
        { label: `Quote for ${c.name}`, intent: `quote:${c.id}` },
        { label: "Other categories", intent: "products" },
      ],
      productLink: `/products#${c.id}`,
    };
  }
  if (intent.startsWith("quote:")) {
    const c = catalog.find((x) => x.id === intent.slice(6));
    return { text: `Great — tell us what you need in ${c?.name || "this category"}:`, quote: { category: c?.name || "" } };
  }
  return null;
};

const matchText = (raw, catalog) => {
  const q = raw.toLowerCase();
  const cat = catalog.find((c) =>
    q.includes(c.id.replace(/-/g, " ")) ||
    c.name.toLowerCase().split(/[\s&]+/).some((w) => w.length > 4 && q.includes(w.replace(/s$/, ""))) ||
    (c.brands || []).some((b) => q.includes(b.toLowerCase())) ||
    (c.models || []).some((m) => q.includes(m.name.toLowerCase().split(" ")[0]) && m.name.length > 4 && q.includes(m.name.toLowerCase().split(" ")[0]))
  );
  if (/(quote|price|pricing|cost|rate|buy)/.test(q)) return cat ? `quote:${cat.id}` : "quote";
  if (cat) return `cat:${cat.id}`;
  if (/(brand|partner|vendor)/.test(q)) return "brands";
  if (/(store|address|visit|where|showroom|location|map)/.test(q)) return "store";
  if (/(call|phone|talk|human|person|contact|director|whatsapp)/.test(q)) return "human";
  if (/(product|offer|sell|supply|catalog|have)/.test(q)) return "products";
  return null;
};

export const getReply = async ({ intent, text }, catalog) => {
  const resolved = intent || matchText(text || "", catalog);
  const reply = resolved && byIntent(resolved, catalog);
  if (reply) return { from: "bot", ...reply };
  return {
    from: "bot",
    text: "I can only answer from our product list for now (a smarter assistant is on the way). Try one of these, or call us on " + CONTACT.mobile + ".",
    actions: MENU,
  };
};
