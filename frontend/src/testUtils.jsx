// Shared helpers for the test suite. Not imported by application code.
import { act, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { SiteProvider, useSite } from "@/context/SiteContext";
import { api } from "@/lib/api";

export const CATALOG = [
  {
    id: "servers",
    name: "Servers",
    short: "Rack and tower",
    description: "Compute for every workload.",
    brands: ["Dell EMC", "HPE"],
    delivers: ["Rack installation", "Annual maintenance"],
    image: "https://img.test/servers.jpg",
    models: [
      { brand: "Dell EMC", name: "PowerEdge R750", highlights: "2U, dual Xeon", specs: ["2x Xeon Gold", "128 GB RAM"], photo: "photos/r750.png", spec_pdf: "specs/r750.pdf", spec_name: "r750-sheet.pdf" },
      { brand: "HPE", name: "ProLiant DL380", highlights: "Gen11", specs: [], photo: "", spec_pdf: "", spec_name: "" },
    ],
  },
  {
    id: "firewalls",
    name: "Firewalls",
    short: "Network security",
    description: "Next-generation protection.",
    brands: ["Sophos"],
    delivers: ["Policy configuration"],
    image: "",
    models: [{ brand: "Sophos", name: "XGS 2100", highlights: "Up to 30 Gbps", specs: [], photo: "", spec_pdf: "", spec_name: "" }],
  },
];

/**
 * Answers the app's axios calls at the transport layer, so real URLs, headers and bodies are exercised.
 * `routes` maps "METHOD /path" to { status, data }, or to a function of the request returning that (or a promise).
 * Returns the list of requests received, which grows as the test runs.
 */
export const mockApi = (routes) => {
  const requests = [];
  api.defaults.adapter = async (config) => {
    const request = {
      route: `${config.method.toUpperCase()} ${config.url}`,
      body: config.data ? JSON.parse(config.data) : undefined,
      authorization: config.headers.get("Authorization"),
    };
    requests.push(request);
    const route = routes[request.route];
    if (!route) throw new Error(`Unmocked request: ${request.route}`);
    const { status = 200, data = {} } = await (typeof route === "function" ? route(request) : route);
    const response = { status, data, headers: {}, config };
    if (status >= 400) throw new AxiosError(`Request failed with status code ${status}`, "ERR", config, null, response);
    return response;
  };
  return requests;
};

/** A promise that the test settles by hand, for observing in-progress states. */
export const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

/** A streaming fetch Response the test feeds step by step, with strings or raw bytes. */
export const openStream = () => {
  const queue = [];
  let waiting = null;
  const deliver = (item) => {
    if (waiting) { waiting(item); waiting = null; } else queue.push(item);
  };
  const enqueue = (chunk) => deliver({ done: false, value: typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk });
  const end = () => deliver({ done: true, value: undefined });
  const read = () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => { waiting = r; }));
  return {
    enqueue,
    end,
    push: (chunk) => act(async () => enqueue(chunk)),
    close: () => act(async () => end()),
    response: { ok: true, status: 200, body: { getReader: () => ({ read }) } },
  };
};

/** A complete streaming fetch Response whose body yields exactly the given chunks. */
export const streamOf = (...chunks) => {
  const stream = openStream();
  chunks.forEach(stream.enqueue);
  stream.end();
  return stream.response;
};

export const sse = (event) => `data: ${JSON.stringify(event)}\n\n`;

export const jsonResponse = (status, data) => ({ ok: status < 400, status, body: {}, json: async () => data });

const Probe = () => {
  const { pathname, hash } = useLocation();
  const { loaded } = useSite();
  return <output data-testid="probe" data-loaded={loaded}>{pathname + hash}</output>;
};

export const currentPath = () => screen.getByTestId("probe").textContent;

/** Renders with a router, the real SiteProvider and toasts, and waits for the catalog request to settle. */
export const renderWithSite = async (ui, { route = "/" } = {}) => {
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <SiteProvider>{ui}<Probe /></SiteProvider>
      <Toaster />
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByTestId("probe")).toHaveAttribute("data-loaded", "true"));
  return result;
};
