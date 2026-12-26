import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Contact from "./Contact";
import { CATALOG, mockApi, renderWithSite } from "@/testUtils";

test("offers every way to reach the team", async () => {
  mockApi({ "GET /categories": { data: CATALOG } });
  await renderWithSite(<Contact />);
  const href = (name) => screen.getByRole("link", { name }).getAttribute("href");
  expect(href(/^Mobile/)).toBe("tel:+919391075707");
  expect(href(/^Office/)).toBe("tel:+914066147707");
  expect(href(/^Email/)).toBe("mailto:sarvesh@sarushatech.com");
  expect(href(/^Showroom/)).toMatch(/^https:\/\/www\.google\.com\/maps/);
  expect(href("Chat on WhatsApp")).toMatch(/^https:\/\/wa\.me\/919391075707\?text=/);
});

test("the enquiry form sends a quote from the website form", async () => {
  const requests = mockApi({ "GET /categories": { data: CATALOG }, "POST /quotes": { data: {} } });
  await renderWithSite(<Contact />);
  await userEvent.type(screen.getByLabelText(/Your name/), "Asha Rao");
  await userEvent.type(screen.getByLabelText(/Phone \*/), "9391075707");
  await userEvent.type(screen.getByLabelText(/Email \*/), "asha@acme.in");
  await userEvent.click(screen.getByRole("button", { name: /Send quote request/ }));
  expect(await screen.findByText(/Thanks, Asha/)).toBeInTheDocument();
  expect(requests[1]).toMatchObject({ route: "POST /quotes", body: { source: "form", name: "Asha Rao" } });
});
