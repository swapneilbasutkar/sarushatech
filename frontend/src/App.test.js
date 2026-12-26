import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { CATALOG, jsonResponse, mockApi } from "@/testUtils";

// Lenis animates real scrolling, which jsdom cannot do.
jest.mock("lenis", () => class {
  raf() {}
  resize() {}
  destroy() {}
  scrollTo() {}
});

// A signed-out Clerk session.
jest.mock("@clerk/react", () => ({
  ClerkProvider: ({ children }) => children,
  Show: ({ when, children }) => (when === "signed-out" ? children : null),
  SignIn: () => <p>Clerk sign-in</p>,
  SignUp: () => <p>Clerk sign-up</p>,
}));

const open = (path) => {
  window.history.pushState({}, "", path);
  render(<App />);
};
const chatLauncher = () => screen.queryByRole("button", { name: "Open chat assistant" });

beforeEach(() => {
  // The home page expects a photo for its featured categories.
  mockApi({ "GET /categories": { data: CATALOG.map((c) => ({ ...c, image: "https://img.test/c.jpg" })) } });
  global.fetch = jest.fn().mockResolvedValue(jsonResponse(200, { enabled: true, publishable_key: "pk_test_1" }));
});

test.each([
  ["/", "home-page"],
  ["/products", "products-page"],
  ["/products/servers/dell-emc-poweredge-r750", "product-detail-page"],
  ["/contact", "contact-page"],
  ["/no/such/page", "home-page"],
])("%s shows the %s, with chat available", async (path, testId) => {
  open(path);
  expect(await screen.findByTestId(testId)).toBeInTheDocument();
  expect((await within(screen.getByTestId("site-footer")).findByRole("link", { name: "Servers" }))).toBeInTheDocument();
  expect(chatLauncher()).toBeInTheDocument();
});

test.each([
  ["/sign-in", "Clerk sign-in", "/sign-in"],
  ["/sign-in/factor-one", "Clerk sign-in", "/sign-in/factor-one"],
  ["/sign-up", "Clerk sign-up", "/sign-up"],
  ["/admin", "Clerk sign-in", "/sign-in"],
])("%s shows %s when signed out, without the customer chat or call bar", async (path, text, finalPath) => {
  open(path);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(window.location.pathname).toBe(finalPath);
  expect(chatLauncher()).not.toBeInTheDocument();
  expect(screen.queryByTestId("mobile-tap-to-call-bar")).not.toBeInTheDocument();
});

test("a visitor can go from the home page to a product and ask for a quote", async () => {
  open("/");
  await userEvent.click(screen.getByRole("link", { name: "Explore Products" }));
  await userEvent.click(await screen.findByRole("link", { name: "XGS 2100" }));
  const page = within(await screen.findByTestId("product-detail-page"));
  await userEvent.click(page.getByRole("button", { name: "Ask for a quote" }));
  expect(within(await screen.findByRole("dialog")).getByLabelText(/Product or model/)).toHaveValue("Sophos XGS 2100");
});

test("sign-in configuration is only requested on team pages", async () => {
  open("/contact");
  await within(screen.getByTestId("site-footer")).findByRole("link", { name: "Servers" });
  expect(global.fetch).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("link", { name: "Team login" }));
  expect(await screen.findByText("Clerk sign-in")).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
