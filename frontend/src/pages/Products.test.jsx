import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Products from "./Products";
import { QuoteDialog } from "@/components/site/QuoteDialog";
import { CATALOG, currentPath, mockApi, renderWithSite } from "@/testUtils";

const setup = async (response = { data: CATALOG }) => {
  mockApi({ "GET /categories": response });
  await renderWithSite(<><Products /><QuoteDialog /></>);
};
const search = (text) => userEvent.type(screen.getByPlaceholderText(/Search e\.g\./), text);
const sections = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const section = (id) => within(screen.getByTestId(`category-section-${id}`));

test("shows every category with its brands, services and models", async () => {
  await setup();
  expect(sections()).toEqual(["Servers", "Firewalls"]);
  const servers = section("servers");
  ["HPE", "Annual maintenance", "PowerEdge R750", "2U, dual Xeon"].forEach((text) => {
    expect(servers.getAllByText(text)[0]).toBeInTheDocument();
  });
  expect(servers.getByRole("img", { name: "PowerEdge R750" })).toHaveAttribute("src", "http://backend.test/api/media/photos/r750.png");
});

describe("search", () => {
  test("by model shows only the matching models, and clearing restores everything", async () => {
    await setup();
    await search("proliant");
    expect(sections()).toEqual(["Servers"]);
    expect(section("servers").getByText("ProLiant DL380")).toBeInTheDocument();
    expect(section("servers").queryByText("PowerEdge R750")).not.toBeInTheDocument();
    expect(screen.getByTestId("products-search-count")).toHaveTextContent('1 category match "proliant"');

    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(sections()).toEqual(["Servers", "Firewalls"]);
    expect(section("servers").getByText("PowerEdge R750")).toBeInTheDocument();
  });

  test("by category or brand shows the whole category, ignoring case and outer spaces", async () => {
    await setup();
    await search("  dell EMC ");
    expect(sections()).toEqual(["Servers"]);
    expect(section("servers").getByText("ProLiant DL380")).toBeInTheDocument();
  });

  test("without matches suggests asking for a quote", async () => {
    await setup();
    await search("typewriter");
    expect(sections()).toEqual([]);
    expect(screen.getByText("Nothing matches that yet.")).toBeInTheDocument();
  });
});

test("the page still renders with a way forward when the catalog fails to load", async () => {
  await setup({ status: 500 });
  expect(screen.getByTestId("products-empty")).toBeInTheDocument();
});

test("the category menu scrolls to the category", async () => {
  await setup();
  const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.getElementById("firewalls").getBoundingClientRect = () => ({ top: 1000 });
  await userEvent.click(within(screen.getByTestId("products-category-menu")).getByRole("button", { name: /Firewalls/ }));
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo.mock.calls[0][0].top).toBeGreaterThan(800);
  scrollTo.mockRestore();
});

test("a model links to its page and can be quoted", async () => {
  await setup();
  await userEvent.click(section("firewalls").getByRole("button", { name: "Ask for a quote" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByLabelText(/Product category/)).toHaveValue("Firewalls");
  expect(dialog.getByLabelText(/Product or model/)).toHaveValue("Sophos XGS 2100");
  await userEvent.keyboard("{Escape}");

  await userEvent.click(section("firewalls").getByRole("link", { name: "XGS 2100" }));
  expect(currentPath()).toBe("/products/firewalls/sophos-xgs-2100");
});

test("a category can be quoted without a model", async () => {
  await setup();
  await userEvent.click(section("servers").getByRole("button", { name: "Quote for this category" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByLabelText(/Product category/)).toHaveValue("Servers");
  expect(dialog.getByLabelText(/Product or model/)).toHaveValue("");
});
