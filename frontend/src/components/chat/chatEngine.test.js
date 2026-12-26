import { AFTER_AI, getReply, streamChat, waLink, welcome } from "./chatEngine";
import { BRAND_GROUPS, CONTACT } from "@/data/site";
import { CATALOG, jsonResponse, sse, streamOf } from "@/testUtils";

const reply = (intent, messages) => getReply({ intent }, CATALOG, messages);
const intents = (r) => (r.actions || []).map((a) => a.intent);
const typed = (text) => ({ from: "user", typed: true, text });
const tapped = (text) => ({ from: "user", text });
const bot = (text) => ({ from: "bot", text });
const waText = (href) => new URL(href).searchParams.get("text");

describe("getReply", () => {
  test("products lists every category in the catalog", async () => {
    const r = await reply("products");
    expect(r.text).toMatch(/2 product categories/);
    expect(r.actions).toEqual([
      { label: "Servers", intent: "cat:servers" },
      { label: "Firewalls", intent: "cat:firewalls" },
    ]);
  });

  test("a category shows its description, brands, models and link", async () => {
    const r = await reply("cat:servers");
    expect(r.text).toContain("Compute for every workload.");
    expect(r.text).toContain("Brands: Dell EMC, HPE.");
    expect(r.list).toEqual([
      { title: "Dell EMC PowerEdge R750", sub: "2U, dual Xeon" },
      { title: "HPE ProLiant DL380", sub: "Gen11" },
    ]);
    expect(r.productLink).toBe("/products#servers");
    expect(intents(r)).toEqual(["quote:servers", "products"]);
  });

  test("a category without models has an empty list", async () => {
    const r = await getReply({ intent: "cat:ups" }, [{ id: "ups", name: "UPS", description: "Power.", brands: ["APC"] }]);
    expect(r.list).toEqual([]);
  });

  test("a category quote is prefilled with that category", async () => {
    const r = await reply("quote:firewalls");
    expect(r.text).toContain("Firewalls");
    expect(r.quote).toEqual({ category: "Firewalls" });
  });

  test("a quote for a category that no longer exists is left blank", async () => {
    expect((await reply("quote:gone")).quote).toEqual({ category: "" });
  });

  test("brands lists each partner group", async () => {
    const r = await reply("brands");
    expect(r.list).toHaveLength(BRAND_GROUPS.length);
    expect(r.list).toContainEqual({ title: "Productivity", sub: "Microsoft" });
  });

  test("a general quote has nothing prefilled and is not a chat lead", async () => {
    const r = await reply("quote");
    expect(r.quote).toEqual({});
    expect(r.lead).toBeUndefined();
  });

  test("store gives the address, map and phone", async () => {
    const r = await reply("store");
    expect(r.text).toContain(CONTACT.address);
    expect(r.links.map((l) => l.href)).toEqual([CONTACT.mapHref, CONTACT.mobileHref]);
  });

  test("human offers WhatsApp, both phones and email", async () => {
    const hrefs = (await reply("human")).links.map((l) => l.href);
    expect(hrefs).toEqual([waLink(), CONTACT.mobileHref, CONTACT.officeHref, `mailto:${CONTACT.email}`]);
  });

  test.each(["nonsense", "cat:gone"])("unknown intent %j falls back to the menu", async (intent) => {
    const r = await reply(intent);
    expect(r).toEqual(await reply("menu"));
    expect(intents(r)).toEqual(["products", "brands", "quote", "store", "human"]);
  });

  test("every button the assistant offers leads somewhere other than the fallback", async () => {
    const menu = await reply("menu");
    const seen = new Set();
    const queue = [...welcome().actions, ...AFTER_AI].map((a) => a.intent);
    while (queue.length) {
      const intent = queue.pop();
      if (seen.has(intent)) continue;
      seen.add(intent);
      const r = await reply(intent);
      if (intent !== "menu") expect(r).not.toEqual(menu);
      queue.push(...intents(r));
    }
    expect([...seen]).toEqual(expect.arrayContaining(["lead", "cat:servers", "quote:firewalls", "menu"]));
  });
});

describe("lead reply", () => {
  test("carries the last five typed questions, and nothing else", async () => {
    const messages = [bot("Hi"), typed("q1"), typed("q2"), bot("a2"), tapped("Which brands?"), typed("q3"), typed("q4"), typed("q5"), typed("q6")];
    const r = await reply("lead", messages);
    expect(r.lead).toBe(true);
    expect(r.quote.message).toBe("Questions from the website chat:\n- q2\n- q3\n- q4\n- q5\n- q6");
  });

  test("has an empty message when nothing was typed", async () => {
    expect((await reply("lead", [bot("Hi"), tapped("Which brands?")])).quote).toEqual({ message: "" });
  });

  test("stays within the backend's 2000 character message limit", async () => {
    const messages = Array.from({ length: 5 }, () => typed("x".repeat(1000)));
    expect((await reply("lead", messages)).quote.message.length).toBeLessThanOrEqual(2000);
  });
});

describe("waLink", () => {
  test("opens a WhatsApp chat with a general message until something is typed", () => {
    const url = new URL(waLink());
    expect(url.origin + url.pathname).toBe(`https://wa.me/${CONTACT.whatsapp}`);
    expect(waText(url.href)).toBe("Hi Sarvesh, I'd like help with an IT requirement.");
    expect(waLink([bot("Hi"), tapped("Which brands?")])).toBe(waLink());
  });

  test("includes only the last three typed questions", () => {
    const text = waText(waLink([typed("one"), typed("two"), tapped("Visit the store"), bot("..."), typed("three"), typed("four")]));
    expect(text).toBe("Hi Sarvesh, I was chatting on the Sarusha website. My questions:\n- two\n- three\n- four\nCan you help?");
  });

  test("encodes characters that would otherwise break the link", () => {
    const question = "R&D: 50% off? #1 + ₹2,00,000 = ok";
    const link = waLink([typed(question)]);
    expect(waText(link)).toContain(`- ${question}\n`);
    expect(new URL(link).hash).toBe("");
  });
});

describe("streamChat", () => {
  const run = async (response) => {
    global.fetch = jest.fn().mockResolvedValue(response);
    const deltas = [];
    await streamChat({ sessionId: "s-1", message: "Hello", onDelta: (d) => deltas.push(d) });
    return deltas;
  };

  test("posts the message with its session", async () => {
    await run(streamOf(sse({ done: true })));
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe("http://backend.test/api/chat");
    expect(init).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json" } });
    expect(JSON.parse(init.body)).toEqual({ session_id: "s-1", message: "Hello" });
  });

  test("delivers deltas in order, including several in one chunk", async () => {
    const deltas = await run(streamOf(sse({ delta: "We " }) + sse({ delta: "supply " }), sse({ delta: "Dell." }) + sse({ done: true })));
    expect(deltas).toEqual(["We ", "supply ", "Dell."]);
  });

  test("reassembles events when every byte arrives separately, including multi-byte characters", async () => {
    const whole = new TextEncoder().encode(sse({ delta: "₹50,000 – नमस्ते 🚀" }) + sse({ delta: "done\n\nnext" }));
    const deltas = await run(streamOf(...Array.from(whole, (_, i) => whole.slice(i, i + 1))));
    expect(deltas).toEqual(["₹50,000 – नमस्ते 🚀", "done\n\nnext"]);
  });

  test("ignores comments and other non-data lines", async () => {
    expect(await run(streamOf(": keep-alive\n\n", sse({ delta: "ok" })))).toEqual(["ok"]);
  });

  test("rejects with the message of an error event, after delivering earlier text", async () => {
    global.fetch = jest.fn().mockResolvedValue(streamOf(sse({ delta: "Partial" }), sse({ error: "Assistant is busy" }), sse({ delta: "late" })));
    const onDelta = jest.fn();
    await expect(streamChat({ sessionId: "s", message: "m", onDelta })).rejects.toThrow("Assistant is busy");
    expect(onDelta.mock.calls).toEqual([["Partial"]]);
  });

  test("rejects with the server's detail on an HTTP error", async () => {
    await expect(run(jsonResponse(429, { detail: "You've sent a lot of messages." }))).rejects.toThrow("You've sent a lot of messages.");
  });

  test.each([
    ["a validation list", jsonResponse(422, { detail: [{ msg: "too long" }] })],
    ["no detail", jsonResponse(500, {})],
    ["a body that is not JSON", { ok: false, status: 502, json: async () => { throw new SyntaxError("Unexpected token <"); } }],
  ])("rejects with a friendly message when an HTTP error has %s", async (_, response) => {
    await expect(run(response)).rejects.toThrow(`The assistant is unavailable. Please call ${CONTACT.mobile}.`);
  });
});
