# Mero Sahara Admin

Staff dashboard for Mero Sahara. Backend: [mero-sahara-backend](https://github.com/aashishg07/mero-sahara-backend) · Mobile app: [mero-sahara-mobile](https://github.com/aashishg07/mero-sahara-mobile)

The dashboard covers assistant verification, requests and quotations,
task assignment, working hours, expenses, finance, emergencies, support, catalog,
reports, staff and audit. It talks to `mero-sahara-backend` (`/api/v1/admin/...`),
following `docs/FRONTEND_INTEGRATION.md` §8 there.

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:5173
```

The dev server proxies `/api` to `http://localhost:8000`, so no CORS setup is needed.
Point it elsewhere with `API_TARGET=http://host:8000 pnpm dev`.

## Hosting on Cloudflare (Workers / Pages)

Build command `pnpm build`, output `dist`. Because the API is then on another
origin, the build needs `VITE_API_BASE`, the backend's address. It is set in
`.env.production` (currently the temporary Render backend; change it to
`https://merosahara.duckdns.org` when moving to Oracle). A Cloudflare build
variable of the same name overrides the file. Also add the dashboard's address to the
backend's `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` (`.env` on the server),
e.g. `https://mero-sahara-frontend.ashish-gautam-naxa.workers.dev`.

## Staff login

Dashboard users are `admin`-type accounts with roles. Create the first one in the backend:

```bash
docker exec -it mero-sahara-dev-web-1 python manage.py create_staff \
  --email you@example.com --name "Your Name" --role "Super Administrator"
```

It prompts for a password. After that, add other staff from **Staff & roles** in the dashboard.
The Django superuser `admin` cannot sign in here (it has no email or account profile).

## How it is organised

- `src/lib/api.ts` — fetch client: Bearer token, one refresh retry on 401, `ApiError {status, message, errors}`.
- `src/lib/auth.tsx` — login/logout, `/auth/me/`, `can(code)` from `user.permissions` (hides UI only; the server enforces).
- `src/components/data.tsx` — `DataTable` (paginated list with URL-synced filters), `ActionButton` (form dialog → POST, then refetch), `Timeline`.
- `src/pages/*` — one file per area. Actions offer only legal next steps; server `409`/`400` messages are shown as-is.

Money is shown exactly as the server returns it — never computed here.

## Deploying

`pnpm build` outputs static files to `dist/`. Serve them behind the same origin as the API
(e.g. nginx `location /api/ { proxy_pass ... }`) with an SPA fallback to `index.html`.
