# Production Deployment Guide

This guide describes how to deploy the **Event Ticket Booking System** to production using:

- **Database**: MongoDB Atlas (free **M0** shared cluster)
- **Backend API**: Render Web Service (`backend/`, configured via [`render.yaml`](../render.yaml))
- **Frontend SPA**: Vercel (`frontend/`, configured via [`frontend/vercel.json`](../frontend/vercel.json)) or Cloudflare (Pages / Workers Static Assets)

Never commit real `.env` files, database credentials, JWT secrets, or admin passwords to Git.

---

## 1. MongoDB Atlas Setup (Free M0 Cluster)

1. **Create a Cluster**
   - Sign in to [MongoDB Atlas](https://cloud.mongodb.com/) and create a new project (e.g., `event-ticket-booking-prod`).
   - Click **Build a Database**, choose the **M0 (Free)** tier, select a cloud region close to your Render region (for example, US East / `us-east-1` if deploying Render to Oregon/Ohio/Virginia), and create the cluster.

2. **Create a Database User**
   - Under **Security → Database Access**, click **Add New Database User**.
   - Choose **Password** authentication, enter a dedicated username (e.g., `boxoffice_app`), and generate a strong random password.
   - Assign **Read and write to any database** (or restrict to the `event_ticket_booking_prod` database).
   - If the generated password contains special URI characters (`@`, `:`, `/`, `?`, `#`, `%`), URL-encode it before placing it in `MONGODB_URI`.

3. **Configure Network Access (Allow-List)**
   - Under **Security → Network Access**, click **Add IP Address**.
   - Render free-tier Web Services do not provide static outbound IPs. Select **Allow Access from Anywhere** (`0.0.0.0/0`) for free-tier deployments, or restrict to Render's static outbound IP addresses if using a paid Render tier.
   - Database access remains protected by TLS encryption and SCRAM password authentication.

4. **Build the Production Connection URI (Separate Database Name)**
   - In **Database → Connect → Drivers**, copy the `mongodb+srv://` connection string.
   - Explicitly add a **separate production database name** (`event_ticket_booking_prod`) in the URI path so production data stays isolated from local (`event_ticket_booking`) and test (`event_ticket_booking_test`) databases:

   ```text
   mongodb+srv://<db_user>:<url_encoded_password>@<cluster-host>/event_ticket_booking_prod?retryWrites=true&w=majority&appName=<cluster_name>
   ```

---

## 2. Generate `JWT_SECRET`

`backend/src/config/env.ts` validates all startup environment variables with Zod and requires `JWT_SECRET` to be **at least 32 characters**. Generate a cryptographically random 256-bit hex secret (64 characters) using either tool:

**Using OpenSSL (macOS / Linux / Git Bash / WSL):**

```bash
openssl rand -hex 32
```

**Using Node.js (cross-platform, including Windows PowerShell):**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Store the generated value in your password manager until you enter it into Render. Do not reuse local development secrets.

---

## 3. Backend Deployment on Render

The Express backend in `backend/` already includes production hardening in `backend/src/app.ts`:

- `app.set('trust proxy', 1)` so `express-rate-limit` on `/api/auth` accurately tracks client IPs behind Render's reverse proxy (`X-Forwarded-For`).
- `parseCorsOrigins(CORS_ORIGIN)` supporting comma-separated frontend origins (with trimming and trailing-slash normalization).
- `helmet()` security headers, `10kb` JSON body limit (`PAYLOAD_TOO_LARGE`), `morgan('combined')` logging when `NODE_ENV=production`, and sanitized `500` error responses.

### Option A: Deploy with Blueprint (`render.yaml`)

1. Push this repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint**.
3. Connect your repository; Render automatically detects [`render.yaml`](../render.yaml) at the repository root.
4. When prompted for `sync: false` secrets/environment variables, supply your production values from Sections 1 and 2 (temporarily set `CORS_ORIGIN` to `http://localhost:5173` or a placeholder HTTPS origin, then update it in Sections 4 or 5 after Vercel or Cloudflare assigns your URL).

### Option B: Manual Web Service Setup

If configuring manually in the Render Dashboard (**New + → Web Service**):

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `backend` |
| **Runtime** | `Node` |
| **Build Command** | `npm ci --include=dev && npm run build` |
| **Start Command** | `npm start` |
| **Health Check Path** | `/api/health` |

> **Why `--include=dev` in `buildCommand`?** Render exposes service environment variables during the build step as well as at runtime. When `NODE_ENV=production` is set, plain `npm ci` omits `devDependencies` (including `typescript`, `@types/*`, and `tsx`), causing `tsc` to fail. Passing `--include=dev` ensures the build succeeds and `tsx` is available if you run `npm run seed:admin` in Render Shell.

### Render Environment Variables

| Key | Example / Placeholder Value | Secret (`sync: false`) | Purpose |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `production` | No | Enables production logging and hides internal error details/stack traces. |
| `PORT` | `10000` | No | Port Express binds to (`10000` is Render's default web service port). |
| `MONGODB_URI` | `mongodb+srv://<db_user>:<password>@<cluster>/event_ticket_booking_prod?retryWrites=true&w=majority` | **Yes** | MongoDB Atlas production connection string (separate DB name). |
| `JWT_SECRET` | `<64-char-hex-from-openssl-or-node>` | **Yes** | HS256 signing secret (minimum 32 characters). |
| `JWT_EXPIRES_IN` | `1d` | No | Access token expiration window. |
| `BCRYPT_ROUNDS` | `10` | No | Bcrypt salt rounds (valid range `4`–`31`; `10` balances security and free-tier CPU latency). |
| `CORS_ORIGIN` | `https://<your-vercel-app>.vercel.app` or `https://<your-project>.pages.dev` | **Yes** (env-specific) | Comma-separated allow-list of permitted browser origins (no secret values). |
| `ADMIN_NAME` | `Box Office Admin` | **Yes** | Initial admin display name (`2`–`60` chars) used by `npm run seed:admin`. |
| `ADMIN_EMAIL` | `admin@yourdomain.example` | **Yes** | Initial admin login email used by `npm run seed:admin`. |
| `ADMIN_PASSWORD` | `<strong-admin-password>` | **Yes** | Initial admin password (`8`–`72` chars, at least 1 letter and 1 digit). |

### Seed the Initial Admin Account (Run Once)

`npm run seed:admin` executes `tsx src/scripts/seed-admin.ts`, which validates `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` against `registerSchema` and idempotently creates the `admin` user in MongoDB if the email does not already exist. It is **not** run automatically on server boot.

- **If using a paid Render tier with Shell access**: open the service's **Shell** tab on Render and run:

  ```bash
  npm run seed:admin
  ```

- **If using the Render Free tier** (interactive Shell is unavailable on Free instances): run the script **once** from your local `backend/` directory targeting your production Atlas `MONGODB_URI` without saving production secrets into `backend/.env`:

  **Bash / macOS / Linux:**

  ```bash
  cd backend
  MONGODB_URI="mongodb+srv://<db_user>:<password>@<cluster>/event_ticket_booking_prod?retryWrites=true&w=majority" \
  JWT_SECRET="<64-char-hex-secret>" \
  ADMIN_NAME="Box Office Admin" \
  ADMIN_EMAIL="admin@yourdomain.example" \
  ADMIN_PASSWORD="<strong-admin-password>" \
  npm run seed:admin
  ```

  **Windows PowerShell:**

  ```powershell
  Set-Location backend
  $env:MONGODB_URI="mongodb+srv://<db_user>:<password>@<cluster>/event_ticket_booking_prod?retryWrites=true&w=majority"
  $env:JWT_SECRET="<64-char-hex-secret>"
  $env:ADMIN_NAME="Box Office Admin"
  $env:ADMIN_EMAIL="admin@yourdomain.example"
  $env:ADMIN_PASSWORD="<strong-admin-password>"
  npm run seed:admin
  Remove-Item Env:MONGODB_URI, Env:JWT_SECRET, Env:ADMIN_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
  ```

  Expected output on first run: `Admin user created: admin@yourdomain.example`. Running it again safely outputs `Admin user already exists: ...`.

### Render Free-Tier Cold-Start Note

Render's **Free** Web Service tier automatically spins down after **15 minutes of inactivity**. The first HTTP request after idle spin-down will pause for roughly **30–60 seconds** while Render boots the container and reconnects to MongoDB Atlas. Subsequent requests respond immediately until the next idle window.

---

## 4. Frontend Deployment on Vercel

1. **Import Project**
   - Go to the [Vercel Dashboard](https://vercel.com/new) and import your GitHub repository.
   - Configure the build settings:
     - **Root Directory**: `frontend`
     - **Framework Preset**: `Vite`
     - **Build Command**: `npm run build` (`tsc --noEmit && vite build`)
     - **Output Directory**: `dist`
     - **Install Command**: `npm ci`

2. **Configure Environment Variable**
   - In Vercel **Project Settings → Environment Variables**, add:
     - **Name**: `VITE_API_URL`
     - **Value**: `https://<your-render-app>.onrender.com/api`
   - As documented in [`frontend/.env.example`](../frontend/.env.example) and `frontend/src/api/client.ts`, `VITE_API_URL` must include the `/api` suffix and omit a trailing slash (e.g., `https://event-ticket-booking-api.onrender.com/api`), because API calls target paths like `/auth/login`, `/events`, and `/bookings`.
   - Deploy (or trigger a **Redeploy** if you add `VITE_API_URL` after the initial deploy, since Vite embeds `VITE_*` variables at build time).

3. **SPA Deep-Link Routing (`frontend/vercel.json`)**
   - [`frontend/vercel.json`](../frontend/vercel.json) defines the SPA fallback rewrite:

     ```json
     {
       "rewrites": [
         {
           "source": "/(.*)",
           "destination": "/index.html"
         }
       ]
     }
     ```

   - This ensures refreshing or directly opening client-side routes such as `/my-bookings`, `/admin/events`, `/login`, or `/register` returns `/index.html` instead of a Vercel `404`.

4. **Update Render `CORS_ORIGIN` to Include the Vercel URL**
   - Copy your deployed Vercel production URL (e.g., `https://box-office-app.vercel.app`).
   - In the Render Dashboard → Web Service → **Environment**, set `CORS_ORIGIN` to your exact Vercel origin (or a comma-separated list if you also attach a custom domain):

     ```text
     https://<your-vercel-app>.vercel.app
     ```

   - Save changes on Render and allow the service to redeploy/restart so the updated `CORS_ORIGIN` takes effect.

---

## 5. Frontend Deployment on Cloudflare

You can host the `frontend/` Vite SPA on Cloudflare either with **Cloudflare Pages** (zero extra config files needed) or **Cloudflare Workers (Static Assets)**.

### Option A: Cloudflare Pages (Recommended for Static SPA)

1. **Connect Git Repository**
   - Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and navigate to **Workers & Pages → Create → Pages** (or **Looking to deploy Pages? Get started**) → **Connect to Git**.
   - Select your GitHub repository and choose the production branch (`main`).
   - Under **Builds & deployments**, configure:
     - **Root directory** (build base directory): `frontend`
     - **Framework preset**: `React (Vite)` (or `None`)
     - **Build command**: `npm run build` (`tsc --noEmit && vite build`; Cloudflare Pages runs `npm ci` automatically when `frontend/package-lock.json` is present)
     - **Build output directory**: `dist`

2. **Configure Environment Variables**
   - In your Pages project under **Settings → Variables and Secrets** (configure for both **Production** and **Preview**), add:
     - **Variable name**: `VITE_API_URL` → **Value**: `https://<your-render-app>.onrender.com/api`
     - **Variable name**: `NODE_VERSION` → **Value**: `20` (ensures Node 20+ LTS for Vite 6, React 19, and React Router 7)
   - Just like Vercel, Vite bakes `VITE_*` variables into the bundle at compile time. If you add or change `VITE_API_URL` after the initial deploy, trigger a new deployment (**Retry deployment** or push a commit).

3. **SPA Deep-Link Routing**
   - Because `frontend/public/` does not include a `404.html` file, Cloudflare Pages automatically applies SPA mode and serves `/index.html` (`200 OK`) when users refresh or open client-side routes directly (`/events`, `/my-bookings`, `/admin/events`, `/login`, `/register`).
   - *(Optional)* If you later add custom error pages or want explicit redirect rules, create `frontend/public/_redirects` with:

     ```text
     /* /index.html 200
     ```

4. **Update Render `CORS_ORIGIN` to Include the Cloudflare Pages URL**
   - Copy your deployed Cloudflare Pages URL (e.g., `https://<your-project>.pages.dev`, or your custom domain).
   - In the Render Dashboard → Web Service → **Environment**, set `CORS_ORIGIN` to your Cloudflare origin (or comma-separate both if keeping Vercel live simultaneously):

     ```text
     https://<your-vercel-app>.vercel.app,https://<your-project>.pages.dev
     ```

   - Save changes on Render and wait for the service restart/redeploy to complete.

### Option B: Cloudflare Workers (Static Assets / Wrangler)

If you create a **Worker** instead of a Pages project (**Workers & Pages → Create → Workers → Import a repository**, or deploy locally with Wrangler):

1. **Create `frontend/wrangler.jsonc`**
   - Workers Static Assets require `not_found_handling` set to `"single-page-application"` so direct refreshes on React Router paths return `/index.html` instead of `404`:

     ```jsonc
     {
       "name": "box-office-frontend",
       "compatibility_date": "2026-12-13",
       "assets": {
         "directory": "./dist",
         "not_found_handling": "single-page-application"
       }
     }
     ```

2. **Build & Deploy Settings**
   - **Root directory**: `frontend`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
   - Set `VITE_API_URL` = `https://<your-render-app>.onrender.com/api` in the Worker's build environment variables (or run `VITE_API_URL=https://<your-render-app>.onrender.com/api npm run build && npx wrangler deploy` locally after `npx wrangler login`).

3. **Update Render `CORS_ORIGIN`**
   - Add `https://<worker-name>.<subdomain>.workers.dev` (or your custom domain) to `CORS_ORIGIN` on Render and save.

---

## 6. Post-Deploy Smoke-Test Checklist

Verify the live deployment end-to-end before sharing the demo URL (substitute `<your-frontend-domain>` with your Vercel `*.vercel.app` or Cloudflare `*.pages.dev` / `*.workers.dev` URL):

- [ ] **Health Check (`GET /api/health`)**
  - Run `curl -i https://<your-render-app>.onrender.com/api/health` (allow up to ~60s if waking from a Render free-tier cold start).
  - Expect HTTP `200 OK` and JSON body `{"data":{"status":"ok"}}`.
- [ ] **Register a Customer Account**
  - Open `https://<your-frontend-domain>/register`, create a new user account, and verify successful sign-in and redirect to `/events` (Event Dashboard) with zero CORS errors in browser DevTools.
- [ ] **Log In as Seeded Admin**
  - Log out, open `/login`, and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Verify the **Admin Console** navigation link is visible.
- [ ] **Create an Event**
  - Navigate to `/admin/events`, click **Create Event**, and publish an upcoming event with a future date/time, unique event code, positive seats, and ticket price. Verify it appears in the Admin table and on `/events`.
- [ ] **Book Tickets (Customer Flow)**
  - Log in as the customer account, browse `/events` (optionally test search/category filter), and book 1–2 tickets on the newly created event. Verify the booking confirmation and that `seatsAvailable` decreases accurately.
- [ ] **View My Bookings**
  - Navigate to `/my-bookings` and confirm the booking is listed with status `confirmed`, accurate ticket count, and correct total amount.
- [ ] **Cancel Booking**
  - Click **Cancel** on the booking in `/my-bookings` and confirm it transitions to `cancelled` and restores the seats on `/events`.
- [ ] **Deep-Link Refresh Check**
  - While on `https://<your-frontend-domain>/my-bookings`, refresh the browser (`F5` / `Ctrl+R`) and verify the page loads cleanly (HTTP `200` via `frontend/vercel.json` on Vercel or Cloudflare SPA fallback, no `404` error). Also verify `/admin/events` refresh while signed in as admin.
