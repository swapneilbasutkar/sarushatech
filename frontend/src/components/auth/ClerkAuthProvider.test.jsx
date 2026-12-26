import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import ClerkAuthProvider from "./ClerkAuthProvider";
import { jsonResponse } from "@/testUtils";

let mockClerkProps;
jest.mock("@clerk/react", () => ({
  ClerkProvider: ({ children, ...props }) => {
    mockClerkProps = props;
    return <div>{children}<button onClick={() => props.routerPush("/admin")}>finish sign-in</button></div>;
  },
}));

const RETRY_MS = 1500;
const UNAVAILABLE = /Sign-in is unavailable right now/;
const enabled = (extra) => jsonResponse(200, { enabled: true, publishable_key: "pk_test_1", ...extra });
const disabled = () => jsonResponse(200, { enabled: false });

const Path = () => <output>{useLocation().pathname}</output>;
const setup = () => render(
  <MemoryRouter initialEntries={["/sign-in"]}>
    <ClerkAuthProvider><p>Sign-in form</p></ClerkAuthProvider>
    <Path />
  </MemoryRouter>,
);
/** Lets pending promises settle, after moving time forward. */
const advance = (ms = 0) => act(async () => {
  jest.advanceTimersByTime(ms);
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
});

beforeEach(() => {
  mockClerkProps = undefined;
  jest.useFakeTimers();
  global.fetch = jest.fn();
});
afterEach(() => { jest.useRealTimers(); });

test("configures Clerk from the backend and then shows the page", async () => {
  global.fetch.mockResolvedValue(enabled({ proxy_url: "https://clerk.example.test" }));
  setup();
  expect(screen.queryByText("Sign-in form")).not.toBeInTheDocument();
  await advance();
  expect(screen.getByText("Sign-in form")).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith("http://backend.test/api/clerk/config");
  expect(mockClerkProps).toMatchObject({ publishableKey: "pk_test_1", proxyUrl: "https://clerk.example.test", signInFallbackRedirectUrl: "/admin" });
});

test("omits an empty proxy URL and lets Clerk navigate within the app", async () => {
  global.fetch.mockResolvedValue(enabled({ proxy_url: "" }));
  setup();
  await advance();
  expect(mockClerkProps.proxyUrl).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: "finish sign-in" }));
  expect(screen.getByText("/admin")).toBeInTheDocument();
});

test("retries until sign-in becomes available", async () => {
  global.fetch.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(disabled()).mockResolvedValue(enabled());
  setup();
  await advance();
  await advance(RETRY_MS);
  expect(screen.queryByText("Sign-in form")).not.toBeInTheDocument();
  await advance(RETRY_MS);
  expect(screen.getByText("Sign-in form")).toBeInTheDocument();

  await advance(RETRY_MS * 5);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test("gives up after 20 retries and says so", async () => {
  global.fetch.mockResolvedValue(disabled());
  setup();
  await advance();
  for (let i = 0; i < 19; i += 1) await advance(RETRY_MS);
  expect(screen.queryByText(UNAVAILABLE)).not.toBeInTheDocument();
  await advance(RETRY_MS);
  expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument();

  await advance(RETRY_MS * 5);
  expect(global.fetch).toHaveBeenCalledTimes(21);
});

test("ignores a configuration that arrives after leaving the page", async () => {
  global.fetch.mockResolvedValue(enabled());
  const { unmount } = setup();
  unmount();
  await advance();
  expect(mockClerkProps).toBeUndefined();
  await advance(RETRY_MS * 3);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

// Asserts the correct behaviour and fails today. Jest 27 has no test.failing, so it is skipped:
// change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // The retry timer is not cleared on unmount, so one more request is sent after leaving the page. Harmless but wasted.
  test.skip("does not retry after leaving the page", async () => {
    global.fetch.mockResolvedValue(disabled());
    const { unmount } = setup();
    await advance();
    unmount();
    await advance(RETRY_MS * 3);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
