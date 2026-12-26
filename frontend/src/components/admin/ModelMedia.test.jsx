import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModelMedia } from "./ModelMedia";
import { CATALOG, jsonResponse, mockApi, renderWithSite } from "@/testUtils";

const authed = async () => ({ headers: { Authorization: "Bearer t" } });
const MB = 1024 * 1024;
const file = (name, type, size) => {
  const f = new File(["data"], name, { type });
  if (size) Object.defineProperty(f, "size", { value: size });
  return f;
};
const photo = (size) => file("front.png", "image/png", size);
const pdf = (size) => file("sheet.pdf", "application/pdf", size);

const setup = async (routes) => {
  const requests = mockApi({ "GET /categories": { data: [] }, ...routes });
  const onSaved = jest.fn();
  await renderWithSite(<ModelMedia c={CATALOG[0]} authed={authed} onSaved={onSaved} />);
  return { requests, onSaved };
};
const r750 = () => within(screen.getByTestId("admin-model-dell-emc-poweredge-r750"));
const dl380 = () => within(screen.getByTestId("admin-model-hpe-proliant-dl380"));

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue(jsonResponse(200, { path: "p" }));
});

test("shows what each model already has", async () => {
  await setup();
  expect(r750().getByRole("img", { name: "PowerEdge R750" })).toHaveAttribute("src", "http://backend.test/api/media/photos/r750.png");
  expect(r750().getByRole("link", { name: "r750-sheet.pdf" })).toHaveAttribute("href", "http://backend.test/api/media/specs/r750.pdf");
  expect(r750().getByRole("textbox")).toHaveValue("2x Xeon Gold\n128 GB RAM");
  expect(r750().getByLabelText("Replace photo")).toBeInTheDocument();

  expect(dl380().getByText("No photo")).toBeInTheDocument();
  expect(dl380().getByLabelText("Upload photo")).toBeInTheDocument();
  expect(dl380().getByLabelText("Upload spec PDF")).toBeInTheDocument();
});

test.each([
  ["photo", "Upload photo", photo(5 * MB), "Photo uploaded"],
  ["spec", "Upload spec PDF", pdf(15 * MB), "Spec sheet uploaded"],
])("uploads a %s of the maximum size to its model", async (kind, label, upload, message) => {
  const { onSaved } = await setup();
  await userEvent.upload(dl380().getByLabelText(label), upload);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(onSaved).toHaveBeenCalledTimes(1);

  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toBe(`http://backend.test/api/admin/categories/servers/models/hpe-proliant-dl380/${kind}`);
  expect(init).toMatchObject({ method: "POST", headers: { Authorization: "Bearer t" } });
  expect(init.body.get("file").name).toBe(upload.name);
});

test.each([
  ["photo", "Upload photo", photo(5 * MB + 1), "File is too large (max 5 MB)"],
  ["spec sheet", "Upload spec PDF", pdf(15 * MB + 1), "File is too large (max 15 MB)"],
])("rejects an oversized %s without uploading it", async (_, label, upload, message) => {
  const { onSaved } = await setup();
  await userEvent.upload(dl380().getByLabelText(label), upload);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});

test.each([
  ["the server's reason", jsonResponse(400, { detail: "Only JPG, PNG or WebP" }), "Only JPG, PNG or WebP"],
  ["a general message when the reply is not JSON", { ok: false, status: 502, json: async () => { throw new SyntaxError("bad"); } }, "Upload failed"],
])("a failed upload shows %s", async (_, response, message) => {
  global.fetch.mockResolvedValue(response);
  const { onSaved } = await setup();
  await userEvent.upload(dl380().getByLabelText("Upload photo"), photo());
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

test("saves specifications, one per line", async () => {
  const { requests, onSaved } = await setup({ "PUT /admin/categories/servers/models/hpe-proliant-dl380/specs": { data: {} } });
  await userEvent.type(dl380().getByRole("textbox"), "Gen11{Enter}64 GB RAM");
  await userEvent.click(dl380().getByRole("button", { name: "Save specs" }));
  expect(await screen.findByText("Specifications saved")).toBeInTheDocument();
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(requests[1]).toMatchObject({ body: { specs: ["Gen11", "64 GB RAM"] }, authorization: "Bearer t" });
});

test("specifications that could not be saved are reported and kept", async () => {
  const { onSaved } = await setup({ "PUT /admin/categories/servers/models/hpe-proliant-dl380/specs": { status: 404, data: { detail: "Model not found" } } });
  await userEvent.type(dl380().getByRole("textbox"), "Gen11");
  await userEvent.click(dl380().getByRole("button", { name: "Save specs" }));
  expect(await screen.findByText("Model not found")).toBeInTheDocument();
  expect(dl380().getByRole("textbox")).toHaveValue("Gen11");
  expect(onSaved).not.toHaveBeenCalled();
});

// Asserts the correct behaviour and fails today. Jest 27 has no test.failing, so it is skipped:
// change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // The file input keeps its value, and browsers fire no change event when the same file is picked again,
  // so retrying after a failed upload silently does nothing. user-event reproduces that browser behaviour.
  test.skip("the same file can be picked again after a failed upload", async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse(503, { detail: "Upload failed, please try again" }));
    await setup();
    const upload = photo();
    await userEvent.upload(dl380().getByLabelText("Upload photo"), upload);
    await screen.findByText("Upload failed, please try again");
    await userEvent.upload(dl380().getByLabelText("Upload photo"), upload);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  });
});
