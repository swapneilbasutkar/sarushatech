import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Admin from "./Admin";
import { CATALOG, currentPath, mockApi, renderWithSite } from "@/testUtils";

// Clerk is a hosted service: stand in for the session it would provide.
let mockSignedIn;
const mockGetToken = async () => "token-1";
jest.mock("@clerk/react", () => ({
  Show: ({ when, children }) => ((when === "signed-in") === mockSignedIn ? children : null),
  UserButton: () => <button>Account</button>,
  useAuth: () => ({ getToken: mockGetToken }),
  useUser: () => ({ user: { primaryEmailAddress: { emailAddress: "guest@example.com" } } }),
}));

const setup = async (me, routes = {}) => {
  const requests = mockApi({
    "GET /categories": { data: CATALOG },
    "GET /admin/me": me,
    "GET /admin/quotes": { data: [] },
    "GET /admin/chat-insights": { data: { total_questions: 12 } },
    ...routes,
  });
  await renderWithSite(<Admin />, { route: "/admin" });
  return requests;
};

beforeEach(() => { mockSignedIn = true; });

test("sends signed-out visitors to sign in without requesting admin data", async () => {
  mockSignedIn = false;
  const requests = await setup({ data: {} });
  expect(currentPath()).toBe("/sign-in");
  expect(requests.map((r) => r.route)).toEqual(["GET /categories"]);
});

test("shows team members the dashboard, and each tab its content", async () => {
  await setup({ data: { is_admin: true } });
  expect(await screen.findByRole("heading", { name: "Sarusha dashboard" })).toBeInTheDocument();
  expect(await screen.findByText("No quote requests yet.")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("tab", { name: "Products" }));
  expect(await screen.findByLabelText("Name")).toHaveValue("Servers");

  await userEvent.click(screen.getByRole("tab", { name: "Chat insights" }));
  expect(await screen.findByTestId("insight-questions")).toHaveTextContent("12");
});

test("authenticates every admin request with the session token", async () => {
  const requests = await setup({ data: { is_admin: true } });
  await screen.findByText("No quote requests yet.");
  const admin = requests.filter((r) => r.route.includes("/admin/"));
  expect(admin.map((r) => [r.route, r.authorization])).toEqual([
    ["GET /admin/me", "Bearer token-1"],
    ["GET /admin/quotes", "Bearer token-1"],
  ]);
});

test("tells someone who is not on the team which account they used, and shows no data", async () => {
  const requests = await setup({ status: 403, data: { detail: "Not an admin" } });
  expect(await screen.findByText("No admin access")).toBeInTheDocument();
  expect(screen.getByText(/guest@example\.com isn't on the Sarusha team list/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument();
  expect(screen.queryByTestId("admin-dashboard")).not.toBeInTheDocument();
  expect(requests.map((r) => r.route)).not.toContain("GET /admin/quotes");
});

test.each([
  ["the server's explanation", { status: 503, data: { detail: "Clerk is not configured" } }, "Clerk is not configured"],
  ["a general message", { status: 500 }, "Could not verify access."],
])("a failed access check shows %s instead of denying access", async (_, me, message) => {
  await setup(me);
  expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  expect(screen.getByText(message)).toBeInTheDocument();
  expect(screen.queryByText("No admin access")).not.toBeInTheDocument();
});
