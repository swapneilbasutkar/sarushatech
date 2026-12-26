import { BRAND_GROUPS, CONTACT } from "@/data/site";

// Quick-reply buttons answer instantly from the catalog; typed questions go to the AI (streamChat).
const MENU = [
  { label: "What products do you offer?", intent: "products" },
  { label: "Which brands?", intent: "brands" },
  { label: "Get a quote", intent: "quote" },
  { label: "Visit the store", intent: "store" },
  { label: "Talk to a person", intent: "human" },
];

export const welcome = () => ({
  from: "bot",
  text: "Hi, I'm the Sarusha assistant. Ask me anything about our products — or tap an option below. I can show what we supply, which brands we carry, or get you a quote.",
  actions: MENU,
});

const byIntent = (intent, catalog) => {
  if (intent === "menu") return { text: "Sure — pick one:", actions: MENU };
  if (intent === "lead") return { text: "I'll send this conversation to Sarvesh so he can reply with options and pricing. Just confirm how to reach you:", quote: {}, lead: true };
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
        { label: "WhatsApp Sarvesh", href: waLink() },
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

export const AFTER_AI = [
  { label: "Send this chat to Sarvesh", intent: "lead" },
  { label: "Get a quote", intent: "quote" },
  { label: "Talk to a person", intent: "human" },
];

export const waLink = (messages = []) => {
  const asked = messages.filter((m) => m.from === "user" && m.typed).slice(-3).map((m) => `- ${m.text}`).join("\n");
  const text = asked
    ? `Hi Sarvesh, I was chatting on the Sarusha website. My questions:\n${asked}\nCan you help?`
    : "Hi Sarvesh, I'd like help with an IT requirement.";
  return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
};

export const getReply = async ({ intent }, catalog, messages = []) => {
  const reply = byIntent(intent, catalog);
  if (reply?.lead) {
    const asked = messages.filter((m) => m.from === "user" && m.typed).slice(-5).map((m) => `- ${m.text}`).join("\n");
    reply.quote = { message: asked ? `Questions from the website chat:\n${asked}`.slice(0, 1900) : "" };
  }
  return { from: "bot", ...(reply || byIntent("menu", catalog)) };
};

export const streamChat = async ({ sessionId, message, onDelta }) => {
  const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, message }),
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(typeof data?.detail === "string" ? data.detail : `The assistant is unavailable. Please call ${CONTACT.mobile}.`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop();
    for (const e of events) {
      if (!e.startsWith("data: ")) continue;
      const msg = JSON.parse(e.slice(6));
      if (msg.delta) onDelta(msg.delta);
      if (msg.error) throw new Error(msg.error);
    }
  }
};
