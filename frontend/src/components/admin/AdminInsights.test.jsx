import { screen, within } from "@testing-library/react";
import { AdminInsights } from "./AdminInsights";
import { mockApi, renderWithSite } from "@/testUtils";

const authed = async () => ({ headers: { Authorization: "Bearer t" } });
const setup = async (response) => {
  const requests = mockApi({ "GET /categories": { data: [] }, "GET /admin/chat-insights": response });
  await renderWithSite(<AdminInsights authed={authed} />);
  await screen.findByTestId("admin-insights");
  return requests;
};
const stats = () => ["questions", "conversations", "week", "chat-quotes"].map((id) => screen.getByTestId(`insight-${id}`).textContent);
const items = (id) => within(screen.getByTestId(id)).queryAllByRole("listitem").map((li) => li.textContent);

test("shows totals, rankings and the latest questions", async () => {
  const requests = await setup({
    data: {
      total_questions: 40, conversations: 12, last_7_days: 7, chat_quotes: 3,
      topics: [{ name: "Firewalls", count: 9 }, { name: "Servers", count: 4 }],
      brands: [{ name: "Sophos", count: 6 }],
      repeated: [{ question: "Do you deliver?", count: 2 }],
      recent: [{ question: "Best UPS?", created_at: "2026-01-05T10:00:00+00:00" }],
    },
  });
  expect(stats()).toEqual(["40", "12", "7", "3"]);
  expect(items("insights-topics")).toEqual(["Firewalls9", "Servers4"]);
  expect(items("insights-brands")).toEqual(["Sophos6"]);
  expect(items("insights-repeated")).toEqual(["Do you deliver?2"]);
  expect(items("insights-recent")).toEqual([expect.stringMatching(/^Best UPS\?.*2026/)]);
  expect(requests.find((r) => r.route === "GET /admin/chat-insights").authorization).toBe("Bearer t");
});

test("explains empty sections before anyone has used the chat", async () => {
  await setup({ data: {} });
  expect(stats()).toEqual(["0", "0", "0", "0"]);
  expect(screen.getAllByText("Not enough questions yet.")).toHaveLength(3);
  expect(screen.getByText("No chat questions yet.")).toBeInTheDocument();
});

test("reports a failure to load", async () => {
  await setup({ status: 500 });
  expect(await screen.findByText("Could not load chat insights")).toBeInTheDocument();
});
