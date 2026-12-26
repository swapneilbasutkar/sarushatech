import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProductDetail from "./ProductDetail";
import { QuoteDialog } from "@/components/site/QuoteDialog";
import { SiteProvider } from "@/context/SiteContext";
import { CATALOG, currentPath, deferred, mockApi, renderWithSite } from "@/testUtils";

const page = (
  <>
    <Routes>
      <Route path="/products/:catId/:slug" element={<ProductDetail />} />
      <Route path="*" element={null} />
    </Routes>
    <QuoteDialog />
  </>
);
const setup = async (route) => {
  mockApi({ "GET /categories": { data: CATALOG } });
  await renderWithSite(page, { route });
};
const R750 = "/products/servers/dell-emc-poweredge-r750";
const DL380 = "/products/servers/hpe-proliant-dl380";
const specs = () => within(screen.getByTestId("product-detail-specs")).getAllByRole("listitem").map((li) => li.textContent);

test("shows a product with its own photo, specs and spec sheet", async () => {
  await setup(R750);
  expect(screen.getByRole("heading", { level: 1, name: "PowerEdge R750" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Dell EMC PowerEdge R750" })).toHaveAttribute("src", "http://backend.test/api/media/photos/r750.png");
  expect(specs()).toEqual(["2x Xeon Gold", "128 GB RAM"]);
  expect(screen.getByRole("link", { name: /Download PDF · r750-sheet\.pdf/ })).toHaveAttribute("href", "http://backend.test/api/media/specs/r750.pdf");
  expect(new URL(screen.getByRole("link", { name: "WhatsApp" }).href).searchParams.get("text")).toContain("Dell EMC PowerEdge R750");
});

test("falls back to the category photo and services when the product has none", async () => {
  await setup(DL380);
  expect(screen.getByRole("img", { name: "HPE ProLiant DL380" })).toHaveAttribute("src", "https://img.test/servers.jpg");
  expect(screen.getByText("Category photo")).toBeInTheDocument();
  expect(specs()).toEqual(["Rack installation", "Annual maintenance"]);
  expect(screen.queryByRole("link", { name: /Download PDF/ })).not.toBeInTheDocument();
});

test("a missing spec sheet can be requested for that product", async () => {
  await setup(DL380);
  await userEvent.click(screen.getByRole("button", { name: "Request the spec sheet" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByLabelText(/Product category/)).toHaveValue("Servers");
  expect(dialog.getByLabelText(/Product or model/)).toHaveValue("HPE ProLiant DL380");
  expect(dialog.getByLabelText(/What do you need/)).toHaveValue("Please send me the spec sheet for this model.");
});

test("links to the other models of the category", async () => {
  await setup(R750);
  await userEvent.click(screen.getByTestId("related-hpe-proliant-dl380"));
  expect(currentPath()).toBe(DL380);
  expect(screen.getByRole("heading", { level: 1, name: "ProLiant DL380" })).toBeInTheDocument();
  expect(screen.queryByTestId("related-hpe-proliant-dl380")).not.toBeInTheDocument();
});

test.each([
  ["unknown model", "/products/servers/no-such-model"],
  ["unknown category", "/products/typewriters/dell-emc-poweredge-r750"],
  ["model of another category", "/products/firewalls/dell-emc-poweredge-r750"],
])("an %s is reported, with a way back to the catalog", async (_, route) => {
  await setup(route);
  expect(screen.getByText("We couldn't find that product.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Browse all products" }));
  expect(currentPath()).toBe("/products");
});

test("does not claim the product is missing while the catalog is loading", async () => {
  const catalog = deferred();
  mockApi({ "GET /categories": () => catalog.promise });
  render(<MemoryRouter initialEntries={[R750]}><SiteProvider>{page}</SiteProvider></MemoryRouter>);
  expect(screen.queryByText("We couldn't find that product.")).not.toBeInTheDocument();
  await act(async () => catalog.resolve({ data: CATALOG }));
  expect(await screen.findByRole("heading", { level: 1, name: "PowerEdge R750" })).toBeInTheDocument();
});
