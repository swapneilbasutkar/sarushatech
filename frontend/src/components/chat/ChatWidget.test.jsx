import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatWidget } from "./ChatWidget";
import { CATALOG, currentPath, jsonResponse, mockApi, openStream, renderWithSite, sse, streamOf } from "@/testUtils";

let requests;

const launcher = () => screen.getByTestId("floating-ai-assistant-trigger");
const chat = () => screen.getByTestId("floating-ai-assistant-window");
const input = () => screen.getByTestId("ai-chat-message-input");
const sendButton = () => screen.getByRole("button", { name: "Send" });
const answer = () => screen.getByTestId("chat-ai-message");

const openChat = async () => {
  await renderWithSite(<ChatWidget />);
  await userEvent.click(launcher());
};
const ask = (text) => userEvent.type(input(), `${text}{Enter}`);
const tap = async (name) => userEvent.click(await within(chat()).findByRole("button", { name }));
const sentBodies = () => global.fetch.mock.calls.map(([, init]) => JSON.parse(init.body));
const sentQuote = () => requests.find((r) => r.route === "POST /quotes").body;

beforeEach(() => {
  requests = mockApi({ "GET /categories": { data: CATALOG }, "POST /quotes": { data: { id: "q1" } } });
  global.fetch = jest.fn();
});

test("opens with a greeting and closes from the header or the launcher", async () => {
  await openChat();
  expect(within(chat()).getByText(/I'm the Sarusha assistant/)).toBeInTheDocument();

  await tap("Close chat");
  expect(screen.queryByTestId("floating-ai-assistant-window")).not.toBeInTheDocument();

  await userEvent.click(launcher());
  expect(chat()).toBeInTheDocument();
  await userEvent.click(launcher());
  expect(screen.queryByTestId("floating-ai-assistant-window")).not.toBeInTheDocument();
});

test("quick replies browse the catalog without calling the AI", async () => {
  await openChat();
  await tap("What products do you offer?");
  await tap("Servers");
  expect(await screen.findByText("Dell EMC PowerEdge R750")).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole("link", { name: /See full category/ }));
  expect(currentPath()).toBe("/products#servers");
});

test("the conversation survives closing and reopening", async () => {
  await openChat();
  await tap("Visit the store");
  await screen.findByRole("link", { name: "Open in Google Maps" });
  await tap("Close chat");
  await userEvent.click(launcher());
  expect(screen.getByRole("link", { name: "Open in Google Maps" })).toBeInTheDocument();
});

test("a category quote is sent as a chat quote for that category", async () => {
  await openChat();
  await tap("What products do you offer?");
  await tap("Firewalls");
  await tap("Quote for Firewalls");
  await userEvent.type(await screen.findByLabelText(/Your name/), "Asha Rao");
  await userEvent.type(screen.getByLabelText(/Phone/), "9391075707");
  await userEvent.type(screen.getByLabelText(/Email/), "asha@acme.in");
  await tap(/Send quote request/);

  expect(await screen.findByText(/Thanks, Asha/)).toBeInTheDocument();
  expect(sentQuote()).toMatchObject({ source: "chat", category: "Firewalls", name: "Asha Rao" });
  expect(sentQuote()).not.toHaveProperty("chat_session_id");
});

describe("typed questions", () => {
  test("stream the answer in, and block further sends until it finishes", async () => {
    const stream = openStream();
    global.fetch.mockResolvedValue(stream.response);
    await openChat();
    await ask("  Best firewall for 50 users?  ");

    expect(within(chat()).getByText("Best firewall for 50 users?")).toBeInTheDocument();
    expect(input()).toHaveValue("");
    expect(sendButton()).toBeDisabled();
    expect(sentBodies()[0].message).toBe("Best firewall for 50 users?");

    await stream.push(sse({ delta: "Try the " }));
    expect(answer()).toHaveTextContent("Try the");
    await stream.push(sse({ delta: "Sophos XGS 2100." }));
    expect(answer()).toHaveTextContent("Try the Sophos XGS 2100.");

    await ask("Another question");
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(input()).toHaveValue("Another question");
    expect(screen.queryByRole("button", { name: "Send this chat to Sarvesh" })).not.toBeInTheDocument();

    await stream.close();
    expect(sendButton()).toBeEnabled();
    expect(screen.getByRole("button", { name: "Send this chat to Sarvesh" })).toBeInTheDocument();
  });

  test("blank input is ignored", async () => {
    await openChat();
    await userEvent.click(sendButton());
    await ask("   ");
    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.queryByTestId("chat-ai-message")).not.toBeInTheDocument();
  });

  test("a server error is shown with ways to continue, and the next question works", async () => {
    global.fetch
      .mockResolvedValueOnce(jsonResponse(429, { detail: "You've sent a lot of messages." }))
      .mockResolvedValueOnce(streamOf(sse({ delta: "Yes, we do." })));
    await openChat();
    await ask("Do you sell UPS?");
    expect(await screen.findByText("You've sent a lot of messages.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send this chat to Sarvesh" })).toBeInTheDocument();

    await ask("Do you sell UPS?");
    expect(await screen.findByText("Yes, we do.")).toBeInTheDocument();
  });

  test("an error event mid-stream is shown", async () => {
    global.fetch.mockResolvedValue(streamOf(sse({ error: "The assistant is unavailable right now." })));
    await openChat();
    await ask("Hello");
    expect(await screen.findByText("The assistant is unavailable right now.")).toBeInTheDocument();
    expect(sendButton()).toBeEnabled();
  });

  test("share one session id, which is kept for the next visit", async () => {
    global.fetch.mockImplementation(async () => streamOf(sse({ delta: "ok" })));
    await openChat();
    await ask("First");
    await waitFor(() => expect(sendButton()).toBeEnabled());
    await ask("Second");
    await waitFor(() => expect(screen.getAllByText("ok")).toHaveLength(2));

    const [first, second] = sentBodies();
    expect(first.session_id).toBeTruthy();
    expect(second.session_id).toBe(first.session_id);
    expect(localStorage.getItem("sarusha_chat_session")).toBe(first.session_id);
  });

  test("reuse the session id from an earlier visit", async () => {
    localStorage.setItem("sarusha_chat_session", "earlier-visit");
    global.fetch.mockResolvedValue(streamOf(sse({ delta: "ok" })));
    await openChat();
    await ask("Hello again");
    expect(await screen.findByText("ok")).toBeInTheDocument();
    expect(sentBodies()[0].session_id).toBe("earlier-visit");
  });

  test("are passed on when handing the chat to a person", async () => {
    localStorage.setItem("sarusha_chat_session", "s-42");
    localStorage.setItem("sarusha_contact", JSON.stringify({ name: "Asha", phone: "9391075707", email: "asha@acme.in" }));
    global.fetch.mockResolvedValue(streamOf(sse({ delta: "Sure." })));
    await openChat();
    await ask("Need 10 laptops");
    await screen.findByText("Sure.");
    expect(decodeURIComponent(screen.getByRole("link", { name: "WhatsApp" }).href)).toContain("- Need 10 laptops");

    await tap("Send this chat to Sarvesh");
    expect(await screen.findByLabelText(/What do you need/)).toHaveValue("Questions from the website chat:\n- Need 10 laptops");
    await tap(/Send quote request/);
    expect(await screen.findByText(/Thanks, Asha/)).toBeInTheDocument();
    expect(sentQuote()).toMatchObject({ source: "chat", chat_session_id: "s-42" });
  });
});

// Each test asserts the correct behaviour and fails today. Jest 27 has no test.failing, so they are
// skipped: change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // patchLast() updates whichever message is last, but quick replies stay clickable while an answer streams.
  test.skip("tapping a quick reply mid-answer does not mix the answer into the quick reply", async () => {
    const stream = openStream();
    global.fetch.mockResolvedValue(stream.response);
    await openChat();
    await ask("Best firewall?");
    await stream.push(sse({ delta: "Try the " }));
    await tap("Visit the store");
    await stream.push(sse({ delta: "Sophos XGS." }));
    await stream.close();
    expect(answer()).toHaveTextContent("Try the Sophos XGS.");
    expect(screen.getByText(/Walk in for live demos/)).not.toHaveTextContent("Sophos XGS.");
  });

  // askAI() shows err.message as is, so visitors see the browser's own "Failed to fetch".
  test.skip("losing the connection shows a friendly message with a phone number", async () => {
    global.fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await openChat();
    await ask("Hello");
    await waitFor(() => expect(sendButton()).toBeEnabled());
    expect(answer()).toHaveTextContent("+91 93910 75707");
  });

  // An empty bot message renders as a spinner, which never goes away if the stream ends without text.
  test.skip("a stream that ends without any text does not leave an endless spinner", async () => {
    global.fetch.mockResolvedValue(streamOf(sse({ done: true })));
    await openChat();
    await ask("Hello");
    await waitFor(() => expect(sendButton()).toBeEnabled());
    expect(answer()).toHaveTextContent(/\w/);
  });
});
