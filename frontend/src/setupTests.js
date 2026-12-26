// Loaded by Jest before every test file.
import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// Several modules read this at import time. Set it here so tests never depend on .env.
process.env.REACT_APP_BACKEND_URL = "http://backend.test";

// Browser APIs jsdom does not implement. Plain functions, because CRA sets `resetMocks`,
// which would strip the implementation from a jest.fn() before each test.
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
global.IntersectionObserver = NoopObserver;
global.ResizeObserver = NoopObserver;

window.matchMedia = (query) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => false,
});
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};

// User-event types key by key; leave headroom for slow CI machines.
jest.setTimeout(20000);

// No test may reach the network: anything not mocked is rejected.
// Required here, not imported, so that it loads after the backend URL is set.
const { api } = require("@/lib/api");
const blocked = (what) => Promise.reject(new Error(`Unmocked network request: ${what}`));

beforeEach(() => {
  localStorage.clear();
  global.fetch = (url) => blocked(url);
  api.defaults.adapter = (config) => blocked(`${config.method} ${config.url}`);
});
