import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Header } from "./Header";
import { MobileBar } from "./MobileBar";
import { QuoteDialog } from "./QuoteDialog";
import { CATALOG, currentPath, mockApi, renderWithSite } from "@/testUtils";

const toggleMenu = () => userEvent.click(screen.getByRole("button", { name: "Menu" }));
const menu = () => screen.queryByTestId("mobile-menu");

beforeEach(() => {
  mockApi({ "GET /categories": { data: CATALOG } });
});

test("the mobile menu opens, and closes after navigating", async () => {
  await renderWithSite(<Header />);
  expect(menu()).not.toBeInTheDocument();
  await toggleMenu();
  await userEvent.click(screen.getByTestId("mobile-nav-contact"));
  expect(currentPath()).toBe("/contact");
  expect(menu()).not.toBeInTheDocument();
});

test("the mobile menu also closes when moving to a section of the same page", async () => {
  await renderWithSite(<Header />);
  await toggleMenu();
  await userEvent.click(screen.getByTestId("mobile-nav-why-sarusha"));
  expect(currentPath()).toBe("/#why");
  expect(menu()).not.toBeInTheDocument();
});

test("the toggle closes an open menu", async () => {
  await renderWithSite(<Header />);
  await toggleMenu();
  expect(menu()).toBeInTheDocument();
  await toggleMenu();
  expect(menu()).not.toBeInTheDocument();
});

test("the header, mobile menu and bottom bar all open the quote dialog, which can be dismissed", async () => {
  await renderWithSite(<><Header /><MobileBar /><QuoteDialog /></>);
  const expectDialogThenDismiss = async () => {
    expect(await screen.findByRole("dialog", { name: "Tell us what you need." })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  };

  await userEvent.click(screen.getByTestId("header-quote-button"));
  await expectDialogThenDismiss();

  await toggleMenu();
  await userEvent.click(screen.getByTestId("mobile-menu-quote"));
  expect(menu()).not.toBeInTheDocument();
  await expectDialogThenDismiss();

  await userEvent.click(screen.getByTestId("mobile-quote-button"));
  await expectDialogThenDismiss();
});

// Asserts the correct behaviour and fails today. Jest 27 has no test.failing, so it is skipped:
// change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // The menu closes only when the path or hash changes, so tapping the current page's link leaves it covering the page.
  test.skip("tapping the link of the current page closes the mobile menu", async () => {
    await renderWithSite(<Header />, { route: "/products" });
    await toggleMenu();
    await userEvent.click(screen.getByTestId("mobile-nav-products"));
    expect(menu()).not.toBeInTheDocument();
  });
});
