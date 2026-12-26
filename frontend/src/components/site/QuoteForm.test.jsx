import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuoteForm } from "./QuoteForm";
import { CATALOG, deferred, mockApi, renderWithSite } from "@/testUtils";

const CONTACT = { name: "Asha Rao", company: "Acme", phone: "9391075707", email: "asha@acme.in" };

/** Renders the form and returns a function giving the bodies of the quotes sent so far. */
const setup = async (props = {}, quoteResponse = { data: { id: "q1" } }) => {
  const requests = mockApi({ "GET /categories": { data: CATALOG }, "POST /quotes": quoteResponse });
  await renderWithSite(<QuoteForm {...props} />);
  return () => requests.filter((r) => r.route === "POST /quotes").map((r) => r.body);
};
const field = (label) => screen.getByLabelText(label);
const submitButton = () => screen.getByRole("button", { name: /Send quote request/ });
const submit = () => userEvent.click(submitButton());
const fillContact = async () => {
  await userEvent.type(field(/Your name/), CONTACT.name);
  await userEvent.type(field(/Company/), CONTACT.company);
  await userEvent.type(field(/Phone/), CONTACT.phone);
  await userEvent.type(field(/Email/), CONTACT.email);
};

test("sends everything the visitor entered and thanks them by first name", async () => {
  const onDone = jest.fn();
  const quotes = await setup({ onDone });
  await fillContact();
  await userEvent.selectOptions(field(/Product category/), "Firewalls");
  await userEvent.type(field(/Product or model/), "XGS 2100");
  await userEvent.type(field(/Quantity/), "2 units");
  await userEvent.type(field(/What do you need/), "Two branches");
  await submit();

  expect(await screen.findByText(/Thanks, Asha\. We've got it/)).toBeInTheDocument();
  expect(quotes()).toEqual([{ ...CONTACT, category: "Firewalls", product: "XGS 2100", quantity: "2 units", message: "Two branches", source: "form" }]);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("sends the source and extra fields, and starts from the initial values", async () => {
  const quotes = await setup({ source: "chat", extra: { chat_session_id: "s-1" }, initial: { ...CONTACT, category: "Servers" } });
  expect(field(/Product category/)).toHaveValue("Servers");
  await submit();
  await screen.findByText(/Thanks, Asha/);
  expect(quotes()[0]).toMatchObject({ source: "chat", chat_session_id: "s-1", category: "Servers", name: "Asha Rao" });
});

// This jsdom fires submit even for invalid forms, so check the validity the browser acts on.
test("requires a name, phone and well-formed email", async () => {
  await setup();
  [/Your name/, /Phone/, /Email/].forEach((label) => expect(field(label)).toBeInvalid());
  await fillContact();
  expect(screen.getByTestId("quote-form")).toBeValid();
  await userEvent.clear(field(/Email/));
  await userEvent.type(field(/Email/), "asha at acme");
  expect(field(/Email/)).toBeInvalid();
});

test("cannot be submitted twice while sending", async () => {
  const pending = deferred();
  const quotes = await setup({ initial: CONTACT }, () => pending.promise);
  await submit();
  expect(submitButton()).toBeDisabled();
  await submit();
  await act(async () => pending.resolve({ data: {} }));
  await screen.findByText(/Thanks, Asha/);
  expect(quotes()).toHaveLength(1);
});

describe("when the request fails", () => {
  test.each([
    ["asks to check contact details on a validation error", { status: 422, data: { detail: [{ msg: "invalid" }] } }, "Please check your name, phone and email."],
    ["shows the server's explanation", { status: 429, data: { detail: "Too many requests. Please call us." } }, "Too many requests. Please call us."],
    ["shows the phone number otherwise", { status: 500 }, "Something went wrong. Please call +91 93910 75707."],
  ])("%s", async (_, response, message) => {
    await setup({ initial: CONTACT }, response);
    await submit();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(field(/Your name/)).toHaveValue("Asha Rao");
    expect(localStorage.getItem("sarusha_contact")).toBeNull();
  });

  test("the visitor can correct and resend", async () => {
    const responses = [{ status: 422 }, { data: {} }];
    const quotes = await setup({ initial: CONTACT }, () => responses.shift());
    await submit();
    await screen.findByText(/Please check your name/);
    await userEvent.clear(field(/Phone/));
    await userEvent.type(field(/Phone/), "04066147707");
    await submit();
    await screen.findByText(/Thanks, Asha/);
    expect(quotes()[1].phone).toBe("04066147707");
  });
});

describe("remembered contact details", () => {
  test("are saved on success, without the enquiry itself", async () => {
    await setup({ initial: { product: "XGS 2100" } });
    await fillContact();
    await submit();
    await screen.findByText(/Thanks, Asha/);
    expect(JSON.parse(localStorage.getItem("sarusha_contact"))).toEqual(CONTACT);
  });

  test("prefill the form, but explicit initial values win", async () => {
    localStorage.setItem("sarusha_contact", JSON.stringify(CONTACT));
    await setup({ initial: { company: "Other Ltd" } });
    expect(field(/Your name/)).toHaveValue("Asha Rao");
    expect(field(/Email/)).toHaveValue("asha@acme.in");
    expect(field(/Company/)).toHaveValue("Other Ltd");
  });

  test.each(["{not json", "null"])("are ignored when storage holds %j", async (stored) => {
    localStorage.setItem("sarusha_contact", stored);
    await setup();
    expect(field(/Your name/)).toHaveValue("");
    expect(field(/Email/)).toHaveValue("");
  });
});

// Asserts the correct behaviour and fails today. Jest 27 has no test.failing, so it is skipped:
// change test.skip to test when fixing the bug.
describe("known bugs", () => {
  // setItem() shares a try block with the request, so full or blocked storage turns an accepted
  // quote into "Something went wrong", inviting the visitor to send it again.
  test.skip("a storage failure after the quote was accepted still shows success", async () => {
    const quotes = await setup({ initial: CONTACT });
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("QuotaExceededError"); });
    try {
      await submit();
      await waitFor(() => expect(quotes()).toHaveLength(1));
      expect(await screen.findByText(/Thanks, Asha/)).toBeInTheDocument();
    } finally {
      setItem.mockRestore();
    }
  });
});
