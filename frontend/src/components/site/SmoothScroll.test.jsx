import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router-dom";
import { SmoothScroll } from "./SmoothScroll";
import { SiteProvider } from "@/context/SiteContext";
import Products from "@/pages/Products";
import { CATALOG, deferred, mockApi } from "@/testUtils";

// Lenis animates real scrolling, which jsdom cannot do. Record where it is asked to go instead.
const mockScrolledTo = [];
jest.mock("lenis", () => class {
  raf() {}
  resize() {}
  destroy() {}
  scrollTo(target) { mockScrolledTo.push(target); }
});

beforeEach(() => {
  mockScrolledTo.length = 0;
});

const lastTarget = () => mockScrolledTo[mockScrolledTo.length - 1];

test("changing page returns to the top, and a hash link goes to its section", async () => {
  render(
    <MemoryRouter initialEntries={["/contact"]}>
      <SmoothScroll />
      <Link to="/products">page</Link>
      <Link to="/products#servers">section</Link>
      <section id="servers" data-testid="servers" />
    </MemoryRouter>,
  );
  mockScrolledTo.length = 0;
  await userEvent.click(screen.getByRole("link", { name: "page" }));
  expect(mockScrolledTo).toEqual([0]);
  await userEvent.click(screen.getByRole("link", { name: "section" }));
  await waitFor(() => expect(lastTarget()).toBe(screen.getByTestId("servers")));
});

test("stops the scroller when unmounted", () => {
  const { unmount } = render(<MemoryRouter><SmoothScroll /></MemoryRouter>);
  expect(window.__lenis).toBeTruthy();
  unmount();
  expect(window.__lenis).toBeNull();
});

// Asserts the correct behaviour and fails today. Jest 27 has no test.failing, so it is skipped:
// change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // The section is looked up once, 250 ms after navigation. When the catalog takes longer than that
  // to load, the section does not exist yet and the visitor stays at the top of the page.
  test.skip("opening a link to a category scrolls there even when the catalog loads slowly", async () => {
    const catalog = deferred();
    mockApi({ "GET /categories": () => catalog.promise });
    render(
      <MemoryRouter initialEntries={["/products#firewalls"]}>
        <SiteProvider><SmoothScroll /><Products /></SiteProvider>
      </MemoryRouter>,
    );
    await act(async () => { await new Promise((r) => { setTimeout(r, 400); }); });
    await act(async () => catalog.resolve({ data: CATALOG }));
    const section = await screen.findByTestId("category-section-firewalls");
    await waitFor(() => expect(lastTarget()).toBe(section));
  });
});
