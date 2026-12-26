import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SiteProvider, useSite } from "./SiteContext";
import { CATALOG, deferred, mockApi } from "@/testUtils";

const Consumer = () => {
  const { categories, loaded, refresh, quote, openQuote, closeQuote } = useSite();
  return (
    <>
      <p>{loaded ? "loaded" : "loading"}</p>
      <ul>{categories.map((c) => <li key={c.id}>{c.name}</li>)}</ul>
      <p>quote {quote.open ? "open" : "closed"} {quote.initial.product}</p>
      <button onClick={refresh}>refresh</button>
      <button onClick={() => openQuote({ product: "XGS 2100" })}>open for product</button>
      <button onClick={() => openQuote()}>open blank</button>
      <button onClick={closeQuote}>close</button>
    </>
  );
};

const setup = () => render(<SiteProvider><Consumer /></SiteProvider>);
const names = () => screen.queryAllByRole("listitem").map((li) => li.textContent);

test("loads the catalog, reporting loading until it arrives", async () => {
  const pending = deferred();
  mockApi({ "GET /categories": () => pending.promise });
  setup();
  expect(screen.getByText("loading")).toBeInTheDocument();

  await act(async () => pending.resolve({ data: CATALOG }));
  expect(await screen.findByText("loaded")).toBeInTheDocument();
  expect(names()).toEqual(["Servers", "Firewalls"]);
});

test.each([
  ["the request fails", { status: 500 }],
  ["the response is not a list", { data: "<html>gateway page</html>" }],
])("finishes loading with an empty catalog when %s", async (_, response) => {
  mockApi({ "GET /categories": response });
  setup();
  expect(await screen.findByText("loaded")).toBeInTheDocument();
  expect(names()).toEqual([]);
});

test("refresh picks up catalog changes", async () => {
  const responses = [[CATALOG[0]], CATALOG];
  mockApi({ "GET /categories": () => ({ data: responses.shift() }) });
  setup();
  await screen.findByText("Servers");
  expect(names()).toEqual(["Servers"]);

  await userEvent.click(screen.getByRole("button", { name: "refresh" }));
  expect(await screen.findByText("Firewalls")).toBeInTheDocument();
});

test("opening a blank quote does not keep the previous product", async () => {
  mockApi({ "GET /categories": { data: [] } });
  setup();
  await screen.findByText("loaded");

  await userEvent.click(screen.getByRole("button", { name: "open for product" }));
  expect(screen.getByText("quote open XGS 2100")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "close" }));
  expect(screen.getByText(/quote closed/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "open blank" }));
  expect(screen.getByText("quote open")).toBeInTheDocument();
});
