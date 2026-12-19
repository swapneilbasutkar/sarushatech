# Sarusha Technologies — Website Redesign

A rebuilt website for Sarusha Technologies, Secunderabad's IT infrastructure partner, that shows every product category, brand and example model at a glance.
It keeps the current content and adds a guided chat assistant (AI connected later) and a quote request that reaches the team by email.

## Who it's for
- IT managers, office admins and school/college buyers in Hyderabad looking for servers, firewalls, networking, laptops, licensing and more.
- Small business owners who need advice on what to buy and want a quick quote or a call.
- The Sarusha team, who receive and review quote requests.

## Core features and experience
- **Home page**: large animated headline, the Sarusha phone number and a "Request a Quote" button near the top. It also shows the trust points (Authorized Microsoft Partner, on-site support, genuine licensing), key numbers (13+ segments, 30+ brands, 24/7 support) and one slow scrolling strip of brand names.
- **Products page**: all 13 categories (Servers, Network Storage, Firewalls & Cybersecurity, Interactive Displays, Networking, Laptops & Desktops, Software & Licensing, Microsoft Surface, Printers & Scanners, UPS & Inverters, Projectors, Monitors, Biometrics & Accessories). Each category shows:
  - what it is for, in one plain sentence
  - the brands supplied
  - 3–4 example models with short highlights, plus an "Ask for a quote" button that pre-fills the form
  - a sticky category menu and a search box so visitors can jump straight to what they need
- **Brands section**: the partner network grouped by Compute, Storage, Security, Networking, Productivity, Displays, Power and Accessories.
- **Why Sarusha**: authorized reseller, pan-India delivery, direct director-level support, end-to-end security.
- **Store & showroom**: address, map link, and the existing storefront and showroom photos, copied from the current site.
- **Quote request form**: name, company, phone, email, product category, quantity and message. Each request is saved and emailed to sarvesh@sarushatech.com, and replying to that email goes straight to the customer.
- **Chat assistant (guided for now)**: a floating chat button on every page. Quick-reply buttons cover "What products do you offer?", "Which brands?", "Get a quote", "Visit the store" and "Talk to a person". Answers come from the site's own product list. The chat can open a quote form inside the chat window, and it is built so a real AI can be connected later without redesigning it.
- **Private admin page**: lists every quote request, newest first, with its status (New / Contacted / Closed). It also lets the team edit categories, brands and example models.
- **Contact**: click-to-call mobile and office numbers, a click-to-email link, and a WhatsApp-style "call now" bar on phones.

## User flow
1. A visitor lands on the home page, reads what Sarusha supplies and taps "Explore Products".
2. They pick a category from the menu or search, and see its brands and example models.
3. They tap "Ask for a quote" on a model, the form opens with that product filled in, and they send it.
4. Or they open the chat, tap "What products do you offer?" and follow the guided answers to a quote or a phone call.
5. Sarvesh receives the email, replies to the customer, and marks the request as Contacted on the admin page.

## UI/UX feel
- Editorial and engineered rather than template-like: bold oversized type, a strong dark-and-light contrast with one sharp accent colour, and asymmetric layouts.
- Signature on-load moment: the hero headline is revealed line by line, with a subtle 3D/parallax tilt on the hero product image.
- Product photos are shown in spotlit, clipped frames. The category grid is a cleanly aligned bento layout.
- Smooth momentum scrolling, gentle scroll reveals and small hover effects on every button and card. All content stays readable even before any animation plays.
- A simple original SVG logo mark for Sarusha, also used as the browser tab icon.
- Fully usable on phones: single-column layouts, a large tap-to-call button and an easy-to-reach chat button.

## Implementation phases
**Phase 1 — MVP (built now)**
- Home, Products, About/Why Sarusha, Store and Contact sections with the new design and motion.
- All 13 categories with brands and example models.
- Quote form: requests are saved and emailed to sarvesh@sarushatech.com.
- Guided chat assistant with ready answers and an in-chat quote form.
- Private admin page for quote requests and product editing.

**Phase 2**
- Connect a real AI to the chat assistant so it answers free-typed questions from the product list.
- Individual product pages with photos and spec sheets (downloadable PDFs).
- An automatic thank-you email sent to the customer after they submit a quote.

**Phase 3**
- Search engine setup (page titles, sharing previews, Google listing).
- A case studies and client logos section.
- WhatsApp chat hand-off and visitor statistics on the admin page.

## Assumptions
- The site runs on React with MongoDB and the platform's Python server, as chosen (not Node/Express).
- The company name stays Sarusha Technologies. Only the logo mark is new; it can be swapped for an official logo if one is supplied.
- All text, phone numbers, the address, the brand list and the store photos come from the current sarushatech.com.
- The example models in each category are typical, well-known models from the listed brands, marked as editable sample content. No prices are shown; every product leads to a quote.
- Quote emails are sent by the platform's built-in email service. They arrive from a shared platform sender address with "Sarusha Technologies" as the sender name, and replying goes straight to the customer.
- The admin page is private: only sarvesh@sarushatech.com can sign in, using the platform's built-in email or Google sign-in. Visitors never need an account.
- Until the AI is connected, the chat only gives pre-written answers. It does not invent replies.
- Product imagery uses the photos from the current site plus suitable stock or generated photos of each category, saved into the site rather than linked from elsewhere.
- The site is in English.
