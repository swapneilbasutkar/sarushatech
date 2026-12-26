import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminQuotes } from "./AdminQuotes";
import { mockApi, renderWithSite } from "@/testUtils";

const authed = async () => ({ headers: { Authorization: "Bearer t" } });

const QUOTES = [
  {
    id: "q1", name: "Asha Rao", company: "Acme", phone: "9391075707", email: "asha@acme.in", category: "Firewalls", product: "XGS 2100",
    quantity: "2 units", message: "Two branches", source: "chat", status: "New", email_status: "sent", thanks_status: "sent", created_at: "2026-01-05T10:00:00+00:00",
    chat_transcript: [{ role: "user", content: "Best firewall?" }, { role: "assistant", content: "Try the XGS 2100." }],
  },
  {
    id: "q2", name: "Ravi", company: "", phone: "9000000000", email: "ravi@example.com", category: "", product: "",
    quantity: "", message: "", source: "form", status: "Contacted", email_status: "failed", thanks_status: "", created_at: "2026-01-04T10:00:00+00:00", chat_transcript: [],
  },
];

const setup = async (routes) => {
  const requests = mockApi({ "GET /categories": { data: [] }, "GET /admin/quotes": { data: QUOTES }, ...routes });
  await renderWithSite(<AdminQuotes authed={authed} />);
  return requests;
};
const rows = async () => (await screen.findAllByTestId("admin-quote-row")).map((row) => within(row));

test("lists each request with contact links, details and delivery status", async () => {
  await setup();
  const [asha, ravi] = await rows();
  expect(asha.getByRole("link", { name: "9391075707" })).toHaveAttribute("href", "tel:9391075707");
  expect(asha.getByRole("link", { name: "asha@acme.in" })).toHaveAttribute("href", "mailto:asha@acme.in");
  expect(asha.getByText("XGS 2100 · 2 units")).toBeInTheDocument();
  expect(asha.getByText("Firewalls")).toBeInTheDocument();
  expect(asha.getByText("Two branches")).toBeInTheDocument();
  expect(asha.getByText(/· Chat$/)).toBeInTheDocument();
  expect(asha.getByRole("combobox")).toHaveValue("New");

  expect(ravi.getByText("General enquiry")).toBeInTheDocument();
  expect(ravi.getByText("Alert: failed · Thank-you: —")).toBeInTheDocument();
  expect(ravi.getByText(/· Form$/)).toBeInTheDocument();
  expect(ravi.getByRole("combobox")).toHaveValue("Contacted");
});

test("shows the chat behind a request only when there was one", async () => {
  await setup();
  const [asha, ravi] = await rows();
  expect(asha.getByText("View chat (2 messages)")).toBeInTheDocument();
  expect(asha.getByText("Best firewall?").textContent).toBe("Visitor: Best firewall?");
  expect(asha.getByText("Try the XGS 2100.").textContent).toBe("Assistant: Try the XGS 2100.");
  expect(ravi.queryByText(/View chat/)).not.toBeInTheDocument();
});

test("changing the status saves it for that request only", async () => {
  const requests = await setup({ "PATCH /admin/quotes/q1": { data: {} } });
  const [asha, ravi] = await rows();
  await userEvent.selectOptions(asha.getByRole("combobox"), "Closed");
  expect(await screen.findByText("Marked as Closed")).toBeInTheDocument();
  expect(asha.getByRole("combobox")).toHaveValue("Closed");
  expect(ravi.getByRole("combobox")).toHaveValue("Contacted");
  expect(requests.find((r) => r.route.startsWith("PATCH"))).toEqual({ route: "PATCH /admin/quotes/q1", body: { status: "Closed" }, authorization: "Bearer t" });
});

test("a status that could not be saved is reported and not shown as changed", async () => {
  await setup({ "PATCH /admin/quotes/q1": { status: 404, data: { detail: "Quote not found" } } });
  const [asha] = await rows();
  await userEvent.selectOptions(asha.getByRole("combobox"), "Closed");
  expect(await screen.findByText("Quote not found")).toBeInTheDocument();
  expect(asha.getByRole("combobox")).toHaveValue("New");
});

test("says so when there are no requests", async () => {
  await setup({ "GET /admin/quotes": { data: [] } });
  expect(await screen.findByText("No quote requests yet.")).toBeInTheDocument();
});

test("reports a failure to load", async () => {
  await setup({ "GET /admin/quotes": { status: 500 } });
  expect(await screen.findByText("Could not load quotes")).toBeInTheDocument();
  expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
});
