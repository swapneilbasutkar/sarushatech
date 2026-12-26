import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminCatalog } from "./AdminCatalog";
import { CATALOG, deferred, mockApi, renderWithSite } from "@/testUtils";

const authed = async () => ({ headers: { Authorization: "Bearer t" } });
const [SERVERS, FIREWALLS] = CATALOG;

const setup = async (routes) => {
  const requests = mockApi({ "GET /categories": { data: CATALOG }, ...routes });
  await renderWithSite(<AdminCatalog authed={authed} />);
  return requests;
};
const field = (label) => screen.getByLabelText(label);
const replace = async (label, text) => {
  await userEvent.clear(field(label));
  await userEvent.type(field(label), text);
};
const save = () => userEvent.click(screen.getByRole("button", { name: "Save changes" }));
const saved = (requests) => requests.filter((r) => r.route.startsWith("PUT"));

test("starts on the first category and loads whichever is picked", async () => {
  await setup();
  expect(field("Name")).toHaveValue("Servers");
  expect(field(/Brands/)).toHaveValue("Dell EMC, HPE");
  expect(field(/What we deliver/)).toHaveValue("Rack installation\nAnnual maintenance");
  expect(field(/Example models/)).toHaveValue("Dell EMC | PowerEdge R750 | 2U, dual Xeon\nHPE | ProLiant DL380 | Gen11");

  await userEvent.click(screen.getByRole("button", { name: "Firewalls" }));
  expect(field("Name")).toHaveValue("Firewalls");
  expect(field(/Example models/)).toHaveValue("Sophos | XGS 2100 | Up to 30 Gbps");
  expect(screen.getByTestId("admin-model-sophos-xgs-2100")).toBeInTheDocument();
});

test("saves the edited category and refreshes the site", async () => {
  let catalog = CATALOG;
  const requests = await setup({
    "GET /categories": () => ({ data: catalog }),
    "PUT /admin/categories/firewalls": ({ body }) => {
      catalog = [SERVERS, { ...FIREWALLS, name: body.name }];
      return { data: catalog[1] };
    },
  });
  await userEvent.click(screen.getByRole("button", { name: "Firewalls" }));
  await replace("Name", "Network firewalls");
  await replace(/Brands/, "Sophos,Fortinet");
  await replace(/What we deliver/, "Setup{Enter}Training");
  await save();

  expect(await screen.findByText("Saved — the website is updated")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Network firewalls" })).toBeInTheDocument();
  expect(saved(requests)).toEqual([{
    route: "PUT /admin/categories/firewalls",
    authorization: "Bearer t",
    body: {
      name: "Network firewalls", short: "Network security", description: "Next-generation protection.",
      brands: ["Sophos", "Fortinet"], delivers: ["Setup", "Training"],
      models: [{ brand: "Sophos", name: "XGS 2100", highlights: "Up to 30 Gbps" }],
    },
  }]);
});

test("reads one model per line, tolerating missing parts and blank lines", async () => {
  const requests = await setup({ "PUT /admin/categories/servers": { data: {} } });
  await replace(/Example models/, "Dell|R760|2U{Enter}{Enter}HPE | ML350{Enter}Custom rack{Enter} | Tower server | Quiet");
  await save();
  await screen.findByText("Saved — the website is updated");
  expect(saved(requests)[0].body.models).toEqual([
    { brand: "Dell", name: "R760", highlights: "2U" },
    { brand: "HPE", name: "ML350", highlights: "" },
    { brand: "", name: "Custom rack", highlights: "" },
    { brand: "", name: "Tower server", highlights: "Quiet" },
  ]);
});

test("cannot be saved twice at once", async () => {
  const pending = deferred();
  await setup({ "PUT /admin/categories/servers": () => pending.promise });
  await save();
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await act(async () => pending.resolve({ data: {} }));
  expect(await screen.findByRole("button", { name: "Save changes" })).toBeEnabled();
});

test.each([
  ["the server's explanation", { status: 404, data: { detail: "Category not found" } }, "Category not found"],
  ["a general message", { status: 422, data: { detail: [{ msg: "too long" }] } }, "Could not save"],
])("a failed save shows %s and keeps the edits", async (_, response, message) => {
  const requests = await setup({ "PUT /admin/categories/servers": response });
  await replace("Short line", "Edited");
  await save();
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(field("Short line")).toHaveValue("Edited");
  expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  expect(requests.filter((r) => r.route === "GET /categories")).toHaveLength(1);
});
