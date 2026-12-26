import { api, errorText, mediaUrl, modelSlug, scrollToId } from "./api";

test("the client talks to the configured backend", () => {
  expect(api.getUri({ url: "/categories" })).toBe("http://backend.test/api/categories");
});

describe("errorText", () => {
  test("uses the server's detail when it is text", () => {
    expect(errorText({ response: { data: { detail: "Too many requests" } } })).toBe("Too many requests");
  });

  test.each([
    ["validation error lists", { response: { data: { detail: [{ msg: "field required" }] } } }],
    ["an empty detail", { response: { data: { detail: "" } } }],
    ["network errors", new Error("Network Error")],
    ["nothing at all", undefined],
  ])("falls back for %s", (_, error) => {
    expect(errorText(error, "Could not save")).toBe("Could not save");
  });

  test("the default fallback gives customers a phone number", () => {
    expect(errorText(new Error("x"))).toMatch(/\+91 93910 75707/);
  });
});

// Must agree with model_slug() in backend/server.py, which resolves these slugs.
test.each([
  [{ brand: "Dell EMC", name: "PowerEdge R750" }, "dell-emc-poweredge-r750"],
  [{ brand: "", name: "Windows Server 2022" }, "windows-server-2022"],
  [{ brand: "TP-Link", name: "Omada (EAP670) / Wi-Fi 6" }, "tp-link-omada-eap670-wi-fi-6"],
  [{ name: "--Rack 42U--" }, "rack-42u"],
  [undefined, ""],
])("modelSlug(%j) is %j", (model, slug) => {
  expect(modelSlug(model)).toBe(slug);
});

test("mediaUrl points at the media endpoint, and is empty without a path", () => {
  expect(mediaUrl("photos/a.png")).toBe("http://backend.test/api/media/photos/a.png");
  expect(mediaUrl("")).toBe("");
  expect(mediaUrl(undefined)).toBe("");
});

describe("scrollToId", () => {
  const originalWidth = window.innerWidth;
  let scrollTo;

  beforeEach(() => {
    scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
    window.innerWidth = 1280;
    document.body.innerHTML = '<section id="servers"></section>';
    document.getElementById("servers").getBoundingClientRect = () => ({ top: 500 });
  });

  afterEach(() => {
    scrollTo.mockRestore();
    window.innerWidth = originalWidth;
    delete window.__lenis;
    document.body.innerHTML = "";
  });

  test("leaves room for the fixed header", () => {
    scrollToId("servers");
    expect(scrollTo).toHaveBeenCalledWith({ top: 412, behavior: "smooth" });
  });

  test("leaves extra room for the category menu on small screens", () => {
    window.innerWidth = 390;
    document.body.insertAdjacentHTML("beforeend", '<div data-testid="products-mobile-category-menu"></div>');
    scrollToId("servers");
    expect(scrollTo).toHaveBeenCalledWith({ top: 360, behavior: "smooth" });
  });

  test("uses the smooth scroller when it is running", () => {
    window.__lenis = { resize: jest.fn(), scrollTo: jest.fn() };
    scrollToId("servers");
    expect(window.__lenis.scrollTo).toHaveBeenCalledWith(document.getElementById("servers"), { offset: -88 });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  test("does nothing when the section does not exist", () => {
    scrollToId("missing");
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
