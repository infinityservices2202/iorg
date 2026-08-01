# iOrganise — Event Management Website

A two-sided event management platform: customers browse and hire event
organizers, planners, caterers, and cameramen; organizers and service
companies post and manage their services, handle booking requests, and
track payments. Dark mode, maroon and gold theme, no gradients.

## Tech stack

- **Backend:** Node.js, Express, SQLite (`better-sqlite3`), JWT auth in an
  httpOnly cookie, `bcryptjs` password hashing, `multer` for portfolio image
  uploads. One server serves both the REST API and the static frontend.
- **Frontend:** Plain HTML/CSS/JS (no framework/build step). Shared design
  tokens and components, a small JS "Shell" that renders the sidebar /
  topbar / bottom-nav / drawer based on the logged-in user's role, and
  lightweight CSS animations.

## Getting started

```bash
npm install
npm run seed     # creates backend/db/iorganise.db and demo data
npm start        # starts the server at http://localhost:4000
```

Then open **http://localhost:4000** in your browser.

Re-run `npm run seed` any time to reset the database back to its original
demo state (this deletes all users, services, bookings, and payments and
recreates the seed data below).

## Demo accounts

All demo accounts use the password `password123`.

| Role      | Email                          |
|-----------|---------------------------------|
| Customer  | customer@demo.demo              |
| Organizer | priya@royalevents.demo          |
| Organizer | arjun@dreamplanners.demo        |
| Organizer | kavita@tastefulcaterers.demo    |
| Organizer | rohan@lensandlight.demo         |
| Organizer | sunita@grandoccasions.demo      |

## Trying the full flow

1. Log in as `customer@demo.demo`, browse a category (e.g. Caterers), open
   a service, click **Hire / Book Now**, fill in the event details, and
   confirm.
2. On the payment page, choose **Card** and enter a card number ending in
   `0000` (e.g. `4111 1111 1111 0000`) to see the decline + retry flow, then
   retry with any other number to complete the payment.
3. Log out and log in as an organizer (e.g. `priya@royalevents.demo`) to see
   the booking request and payment status on the organizer dashboard.
4. As an organizer, try **+ Add Service** to post a new listing (with an
   optional portfolio image), and toggle availability / edit / delete from
   **My Services**.

## Project structure

```
backend/
  server.js          Express app entry point
  db/
    schema.sql        Table definitions
    index.js           Opens/initializes the SQLite database
    seed.js             Demo data
  middleware/auth.js   JWT cookie auth, role guards
  routes/              auth.js, services.js, bookings.js, payments.js
  uploads/             Organizer-uploaded portfolio images (gitignored)
frontend/
  index.html           Public animated home page
  pages/auth/          Login, signup
  pages/customer/      Dashboard, categories, listing, details, booking,
                       payment, history, profile
  pages/organizer/     Dashboard, add/edit service, my services, requests,
                       payments, company profile
  css/                 theme.css (design tokens), components.css, shell.css
                       (sidebar/topbar/bottom-nav/drawer), animations.css,
                       home.css, app.css
  js/                  api.js (fetch wrapper), shell.js (role-based nav),
                       reveal.js (scroll animations), util.js
  assets/placeholders/ Generated flat-color SVG portfolio images used by
                       the seed data
```

## Key decisions & known limitations

- **Payment gateway is mocked.** There's no real Stripe/Razorpay
  integration — that requires your own API keys. The mock gateway in
  `backend/routes/payments.js` has deterministic test hooks (a card number
  ending in `0000`, or a UPI ID containing "fail") so you can demo the
  decline + retry flow. Swapping in a real gateway means replacing the
  `mockGatewayCharge` function and the corresponding request/webhook
  handling in that file.
- **SQLite** is used for simplicity; for production scale you'd want to
  migrate to Postgres (the query layer is plain SQL via `better-sqlite3`,
  so this is a moderate, not trivial, change).
- **Portfolio images** are stored on local disk under `backend/uploads/`.
  For a multi-instance production deployment you'd want S3 or another
  object store instead.
- **No admin panel** — explicitly out of scope for the first version per
  the product spec.

## Possible next steps

- Real payment gateway integration.
- Hosted Postgres + S3-style image storage.
- Ratings/reviews, notifications, admin panel, and the other "future
  enhancements" from the product spec.
