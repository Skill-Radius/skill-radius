# SkillRadius

Online learning platform: courses, certifications and live trainings.

| Folder | What it is | Runs on |
|---|---|---|
| `frontend/` | The website. Plain HTML, CSS and JavaScript, no build step. | Render static site, https://skillradius.in |
| `server/` | The API. Node.js, Express and MongoDB. | Render web service, https://api.skillradius.in |

## Run it locally

```bash
# website
cd frontend && python3 -m http.server 8080      # http://localhost:8080

# API
cd server && npm install
cp .env.example .env                            # fill in MONGODB_URI
npm run dev                                     # http://localhost:4000/health  (no database needed: without MONGODB_URI it keeps data in memory)
npm test
```

## Deploying

Pushing to `main` deploys both parts on Render.

| Service | Root | Build | Start / publish |
|---|---|---|---|
| Website (static site) | repo root | none | publish directory `frontend` |
| API (web service) | repo root | `cd server && npm ci` | `cd server && npm start` |

Secrets (database address, keys) are set in Render's Environment tab. They never go in this repo.

## Status

**On the server (step 1, built and tested, not deployed yet):** accounts (sign-up with an emailed code, login,
forgotten password), website form requests, and orders paid through Razorpay.

**Still in the visitor's browser:** lesson progress, exams and certificates, support tickets, email preferences,
and everything in the admin and trainer panels except the Requests list.

The website switches on the server with one line: `SR.API_BASE` at the top of `frontend/assets/js/data.js`.
Empty, the site runs as a demo, as it does today.

## API (`/api/v1`)

| Area | Routes |
|---|---|
| Accounts | `POST /auth/signup`, `/auth/verify`, `/auth/resend`, `/auth/login`, `/auth/login-code`, `/auth/forgot`, `/auth/reset`, `/auth/password`, `/auth/logout`; `GET` and `PATCH /auth/me` |
| Form requests | `POST /leads`; admins: `GET /admin/leads`, `PATCH /admin/leads/:id` |
| Organisations | admins: `POST /admin/orgs`, `GET /admin/orgs`, `GET /admin/orgs/:id/members`, `POST /admin/orgs/:id/invites` (role `member` or `coordinator`); coordinators: `GET /org/members`, `POST /org/invites`, `POST /org/invites/:id/cancel`; any member: `GET /org` |
| Invitations | `GET /invites/:token`, `POST /invites/:token/accept` (new person: name, phone, password; existing account: added, then logs in as usual) |
| Connect (from a partner's ecosystem page) | admins: `POST /admin/orgs/:id/connect-key` (shows the key once), `POST /admin/orgs/:id/connect-key/off`; anyone with a signed link: `POST /connect` `{org, token, agree?}` → `next`: `confirm`, `enter` or `login` |
| Orders | `POST /orders/quote`, `POST /orders`, `POST /orders/:id/verify`, `GET /orders`, `GET /orders/:id`, `GET /enrollments` |
| Razorpay | `POST /webhooks/razorpay` |

How it stays safe:
- Passwords are stored hashed (scrypt). Login codes and session tokens are stored hashed too.
- The login is an HttpOnly cookie, so page scripts can't read it. Five wrong passwords lock the account for 15 minutes.
- Prices come from `server/src/catalog.json`, never from the browser. After changing a price, batch or coupon in
  `frontend/assets/js/data.js`, run `npm run catalog` in `server/`. `npm test` fails if you forget.
- A learner is enrolled only after Razorpay's signature and the amount are checked. The website's confirmation and
  Razorpay's webhook can both arrive; the learner is enrolled and emailed once.
- The checkout page never asks for card or UPI details. Razorpay collects them in its own window.

## Going live (once)

1. Create a MongoDB Atlas project and cluster for SkillRadius. Put its connection string in `MONGODB_URI`.
2. Create the Render web service (see Deploying) and set every value from `server/.env.example`.
3. In `server/`, run `npm run check-db` with the real `MONGODB_URI`. It tests the database code in throwaway
   collections. **This has not been run yet: the tests so far used an in-memory stand-in for the database.**
4. Razorpay: add the test keys, set up the webhook, and make one test payment from the website.
5. Point `api.skillradius.in` at the Render service. Use this address, not the `onrender.com` one: the login cookie
   only works when the API and the website share the `skillradius.in` domain.
6. Set `SR.API_BASE = "https://api.skillradius.in/api/v1"` in `frontend/assets/js/data.js`.
7. Sign up on the website, then run `npm run make-admin -- you@skillradius.in` to make that account an admin.
8. Swap the Razorpay test keys for live keys.

Not built yet: file uploads (resumes, scholarship proof), so those forms save the file name only.
