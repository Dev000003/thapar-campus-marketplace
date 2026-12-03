# CampusX · Thapar University, Patiala

A TIET campus marketplace built with Next.js App Router, React, Tailwind CSS and Supabase PostgreSQL, Auth, private Storage and Realtime. The homepage uses the supplied photograph of the TIET campus. Switch between light and dark using the theme button in the top bar.

## Run the classroom demonstration

Install Node.js 22 or 24 LTS. Unzip the project, open Terminal in its folder and run:

```sh
npm ci
npm run dev
```

Open **http://localhost:3000**. The first visit creates a persistent PGlite PostgreSQL database in `.classroom/postgres` and applies the real migrations and seed. Allow a few seconds for initialization. Visitors start signed out. Register a fictional profile, or sign in as a fictional name, an `@thapar.edu` demo address, and a hostel. Visit /login to use another fictional profile. This mode is intended for a local practical with fictional data. The Supabase configuration below enables actual email verification and campus accounts.

| Seed data | Count |
|---|---:|
| Hostels | 17 (10 boys’ halls and 7 girls’ residences or blocks) |
| Categories | 8 |
| Fictional student profiles | 20 |
| Listings | 30 (26 available, 1 reserved, 2 sold, 1 exchanged) |
| Campus requests | 10 |
| Private conversations | 5 |
| Conversation members / sample messages | 10 / 15 |

The supplied boys’ names are preserved. For the girls’ list, Vasudha E and G have separate codes. The TIET directory lists Ira (I), Ananta (N), Dhriti (PG), Vahni (Q) and Pavani (formerly PG-2). The project uses the directory distinction between Dhriti and Pavani. The seeded listing profiles use the sample names supplied for this project. Classroom profiles are examples, not verified identities. The product photos illustrate the fictional inventory. [TIET girls’ hostel directory](https://www.thapar.edu/students/pages/girls-hostel)

## Use the full Supabase stack on a Mac

1. Start Docker Desktop or another Docker-compatible engine. From the extracted project root, run `npx --yes supabase@2.122.1 start`. First startup pulls the service images, applies every migration and seeds the database. Run `npx --yes supabase@2.122.1 status` to see the API URL, local keys, Studio and the email inbox. The local Supabase stack uses the same Google OAuth flow as a hosted project; configure its Google provider before testing real student sign-in.
2. Run `cp .env.example .env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` to the local API URL, typically `http://127.0.0.1:54321`. Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the **publishable** key (or the legacy **anon** key). Stop and restart `npm run dev` after editing this file.
3. The student form asks for full name, `@thapar.edu` email and hostel. Classroom mode accepts fictional profiles directly. Connected mode verifies the university Google account. For local Supabase OAuth, create a Google Web OAuth client, register http://127.0.0.1:54321/auth/v1/callback as its redirect URI, enable the Google provider in supabase/config.toml under [auth.external.google] with enabled = true, client_id and secret read from environment, then restart the stack. Open http://localhost:3000/login.
4. To sign in as the fictional accounts, follow **Create the demo logins** below. Open separate browser profiles or a private window for a two-student Realtime demonstration. To stop the local services, run `npx --yes supabase@2.122.1 stop`.

## Connect a hosted Supabase project

1. Create a fresh Supabase project. Under **Settings → API Keys**, copy the publishable key. Copy the project URL from **Connect**. Put them in `.env.local` using the two variable names above. Keep the server secret or service-role key exclusively in the separate seed environment file.
2. In a terminal at the project root run the following commands. Replace `YOUR_PROJECT_REF` with the project reference from Settings. The CLI will ask for authorization or database credentials when needed.

   ```sh
   npx --yes supabase@2.122.1 login
   npx --yes supabase@2.122.1 link --project-ref YOUR_PROJECT_REF
   npx --yes supabase@2.122.1 db push --include-seed
   ```

   For a campus instance with only real student accounts, use `db push` without the seed option. The hostel and category lookup tables are populated by a migration in both cases.
3. In Supabase Authentication → Providers, enable Google. In Google Cloud create a Web OAuth client and register the exact callback URI shown by Supabase. Copy its client ID and secret into the Google provider settings. In Supabase URL Configuration set the frontend Site URL and allow its /login redirect. The database requires a confirmed @thapar.edu identity. Use the same Google account when returning.
4. Restart the frontend with `npm run dev`. For a production Node server, set the same two public values **before building**, run `npm ci && npm run build && npm start` and visit the configured site URL. The Supabase mode disables the classroom persona API. This repository uses Node server routes and supports a standard Next.js Node deployment.

The migrations create the private `listing-photos` bucket, its 5 MiB object limit, folder policies and the Realtime publication entry. Both Supabase values are required when connecting. If authorization fails, check that migrations ran, email confirmation succeeded and the account was created after the campus schema was installed. [Supabase local development](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Storage access](https://supabase.com/docs/guides/storage/security/access-control) · [Realtime changes](https://supabase.com/docs/guides/realtime/postgres-changes)

## Create the demo logins

The SQL seed creates the 20 labelled student profiles and their inventory. The Auth Admin API links login identities to those existing profiles. Use this option for a classroom Supabase project.

1. Run `cp .env.seed.example .env.seed.local`.
2. Set `SUPABASE_URL` to the same project URL. Set `SUPABASE_SECRET_KEY` to its secret key (or legacy service-role key). Set `DEMO_PASSWORD` to a password of your choice, at least 12 characters. Both env files are gitignored.
3. Run `npm run seed:accounts`. Already-linked profiles are skipped. The generated identities can be used in direct Auth API tests with the chosen password, for example `demo01@campus.example.invalid` (Jasmine Kaur) or `demo17@campus.example.invalid` (Jyotirmay). The app login form uses Google OAuth and does not provide a password sign-in control. All 20 email addresses use the same two-digit sequence. The reserved domain makes the identities recognizably fictional. The Admin API confirms these demo identities. Real students use their campus inboxes.

## Application pages

| Path | Intended behavior |
|---|---|
| `/` | Campus photograph, category navigation, search and recent listings |
| `/browse`, `/browse/hostels`, `/browse/categories` | SQL keyword search, INR price range, hostel, category, sale/exchange and sorting |
| `/listings/<id>` | Product gallery, condition, seller and contact |
| `/sell` | Create or edit a sale or exchange, with up to four photographs |
| `/requests`, `/requests/new` | Post a requirement, set a budget, see relevant available listings and contact the requester |
| `/messages` | Private two-person conversations, live updates and persistent history |
| `/dashboard` | Own listings, requests, messages, completed trades, status changes, deletion and profile editing |
| `/login`, `/register` | Name, campus email and hostel; Google verifies the email in Supabase mode |
| `/saved` | Bookmarks for the current profile on this browser |
| `/settings` | Profile link and account details |

## Project files and academic material

| Location | Role |
|---|---|
| `supabase/migrations/` | Ordered migrations for the eight tables, constraints, access policies, lookup data, storage, reporting and update consistency |
| `supabase/seed.sql` | Idempotent SQL seed for the 20 fictional profiles and associated records |
| `data/fixtures.mjs`, `scripts/generate-seed.mjs` | Human-editable sample data and the generator. Run `npm run seed:generate` after changing fixtures. Existing rows retain their values on a seed rerun. Review generated migration changes before applying to an existing project. |
| `lib/market.ts` | Shared browser data access. Connected mode uses the user’s Supabase session for database, photos and chat. |
| `lib/classroom-db.mjs`, `app/api/classroom/` | Local PostgreSQL demonstration with role-scoped transactions and server-sent events |
| `components/`, `app/` | Reusable screens, navigation, forms and Next.js entry points |
| `styles/theme.css`, `app/globals.css` | Central colour and typography tokens, shared components and responsive breakpoints |
| `public/tiet-campus.webp`, `public/catalog/` | User-supplied campus photo and locally bundled demo imagery |
| `docs/DATABASE.md` | Tables and relationships, normalization, indexes, constraints, transactions, RLS and a five-minute practical |
| `docs/academic-queries.sql` | Runnable joins, aggregates, correlated subquery, reporting views and metadata queries |

## Verify the project

```sh
npm run typecheck
npm test
npm run build
```

The tests create an isolated temporary PostgreSQL database. They exercise the actual SQL migrations, fixtures, listing operations, gallery permissions, account rules, message notifications, private membership, request matching and competing status changes. The test directory is removed when the run completes.

## macOS and VS Code: exact commands

Install Node.js 24 LTS from https://nodejs.org and VS Code from https://code.visualstudio.com. In VS Code run “Shell Command: Install code command in PATH” from the Command Palette. Then in Terminal:

```sh
cd ~/Downloads
unzip CampusX_Audited.zip
cd thapar-campus-marketplace
node --version
npm --version
npm ci
code .
npm run dev
```

Open http://localhost:3000. Use VS Code Terminal → New Terminal for checks:

```sh
npm run typecheck
npm test
npm run build
```

Stop dev with Control-C before starting a production server against the same local database. For a **local-only** production demo:

```sh
CLASSROOM_ENABLED=1 npm start -- --hostname 127.0.0.1
```

Classroom mode has no password authentication: names, email addresses and hostels are fictional demo selectors. Never expose it to a network or store personal data in it. Dev binds to loopback by default. Production disables the demo API unless explicitly enabled; Vercel always disables it. Persistence is in `.classroom/postgres`; keep this directory between runs. To reset, stop the server, rename `.classroom` to a backup, and restart.

## Vercel deployment

1. Configure a hosted Supabase project and Google OAuth as above; apply migrations before deploying.
2. Push this source folder to your own Git repository, excluding `.env*` secrets, `node_modules`, `.next`, and `.classroom` (see `.gitignore`). Import that repository into Vercel. Select Next.js, Node 24, install command `npm ci`, build command `npm run build`; leave the output directory at the framework default.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production and any Preview environment you use. Also set `CLASSROOM_DISABLED=1`. Never add a service-role/secret key with a `NEXT_PUBLIC_` prefix.
4. Deploy. In Supabase Auth set Site URL to your production HTTPS origin and allow `https://YOUR-SITE.vercel.app/login`. Allow `http://localhost:3000/login` for development. In Google configure the **Supabase** callback URI, not the frontend login page.
5. Redeploy after changing public environment variables. Test two actual campus accounts, photo upload, private chat, refresh persistence and mobile layout using `docs/ACCEPTANCE.md` before sharing the deployment.

No Vercel deployment or external account changes were performed by this audit. Configuration references: [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

## Deliverable map and architecture

- Source: this entire folder.
- Schema: ordered `supabase/migrations/*.sql`; `docs/schema.sql` concatenates the same files for an empty Supabase database. Use migrations **or** the combined schema, never both on the same database.
- Seed: `supabase/seed.sql` (fictional rows; Auth demo logins require the separate Admin script).
- ER diagram: `docs/ER.mmd`; relationships and deletion rules: `docs/DATABASE.md`.
- Exactly 15 demonstration statements: `docs/academic-queries.sql`.
- Audit evidence and limitations: `docs/AUDIT.md`; manual acceptance checklist: `docs/ACCEPTANCE.md`.
- Lab explanation: `docs/VIVA.md`.

Change layout, copy and CSS in `components/`, `app/globals.css`, and `styles/theme.css`. Keep persistence operations in `lib/market.ts`, local operations in `lib/classroom-db.mjs`, and database invariants in migrations. React forms call the service layer; they do not contain SQL. Both backends use the same domain types and migrations. Bookmarks are deliberately per-browser localStorage; listings, requests, profiles and chat are database records.

## Updated navigation and profile behavior

The desktop sidebar contains Home, Browse, Sell an item, Campus requests, Messages, Saved, Profile and Settings, plus one Campus Only card with a shield icon. At mobile widths the sidebar opens from the menu icon. A sticky, translucent top bar contains CampusX, the rounded Thapar Institute and Patiala selector, search, an All halls selector, theme, notification and profile controls. Selecting a hall opens Browse with that hostel filter. The university dropdown closes on outside click or Escape; its plus button reveals “coming soon.” Notifications currently show an empty state; there is no notification backend. The illustrated home category strip filters listings in place. For sale and Requests change the home results without leaving the page, and the hero has posting actions for both. Search opens filtered Browse results. Desktop home listings use four columns.

Registration asks for a name, `@thapar.edu` address and hostel. In the local classroom, the typed address is format-checked but **not ownership-verified**; do not use this mode for real accounts. With Supabase, Google OAuth and the database require a confirmed matching institutional address. The internal `college_id` column remains in the schema for compatibility but is generated for new profiles and is not requested from users. Own listings can be deleted in Dashboard → Listings; the database retains existing conversation history.
