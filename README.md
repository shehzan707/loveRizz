# LoveRizz

LoveRizz is a personal gift studio for friends and family. The Vercel build uses a separate Supabase project and invitation-only accounts. The local Node server uses a private directory and open local registration. No local accounts or uploads are copied between the two.

## Private cloud deployment

1. In an independent Supabase project, apply `backend/cloud/setup.sql` as the project administrator. Keep the Data API enabled for the public schema. Browser roles have no access to the table or write function.
2. Configure production-only server variables `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in Vercel. Never expose the secret to browser code or commit credentials. Use Node 24 and the build command in `vercel.json`.
3. With the same two variables and `GIFT_ORIGIN` set to your final HTTPS origin in a private local process, run `node backend/cloud/provision.mjs`. It creates the private storage bucket and writes an owner link in a personal HTML file in your home folder. Keep this file private and delete it after you register. The link expires in seven days.
4. Save the recovery code, open `/admin`, and use **New invitation** to give each person a separate registration link. Only the digest is stored. An unused invitation expires after seven days and can be revoked. Recipients only need their gift link and any passkey.

The cloud server reserves storage before issuing a signed upload URL. It checks size and file signatures before accepting the object. Limits are 12 MiB per compressed image, 25 MiB per song, 50 MiB per video, 100 MiB per account by default and 900 MiB of total reservations and uploads. Old unused media and expired reservations are collected on subsequent admin or upload activity. Storage and traffic quotas still apply. The shared revision check serializes writes for a small private group.

## Local use

Use Node.js 24.12 or newer with npm and native TypeScript support. Development and production each need exclusive access to their own data directory. Stop the development server before starting the production build against the same directory.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Use the URL printed by Vite. The reference checkout uses port 8080.

- Open `/demo` for a sample birthday with illustrative AI-generated photos and original music. The keypad shows its own temporary demo code.
- Start at `/create`, pick an occasion, register and keep the recovery code somewhere private. It is shown once and rotated after recovery. The account email is an identifier and is not verified. Losing both the password and code prevents account recovery.
- Enter names, a private note or media, and a four-digit gift passkey. A blank section is skipped. The opening, welcome and hint are public. The default opening includes the recipient name. Customize the opening and heading to hide the name. Leave the hint blank to omit it.
- Select **Review** and **Preview the full gift**. Publish deliberately. The share page offers classic and heart QR codes, PNG and SVG downloads, printing, WhatsApp and the browser share sheet. Only the person using the share page can initiate sending. Share the passkey separately. The copy-passkey button is available when the sender has just entered it. Saved passkeys cannot be read back.
- `/dashboard` lists your own gifts and latest edits. Duplicates get independent IDs and need a new passkey. Autosave only modifies the editable version. Publish changes to update the same link. Unpublish or archive to disable public access. A recipient can retain copies of anything already viewed.
- `/gift/<id>` has no business navigation. Sound is requested after a successful unlock, or after tapping reveal for a gift without protection. A play control appears if autoplay is blocked. The demo uses a small synthesized audio loop. Uploaded audio and video must be playable in the recipient’s browser.

## Local owner setup

Register your own account first. Copy its account ID from the bottom of **My gifts**. Set the server environment variable `GIFT_ADMIN_ID` to that ID and restart the application. Only that account can access `/admin`. There is no shared admin password or automatic first-user promotion. Use the admin page to configure the public support email, enabled themes, new publication limits, music and video options. Search accounts and gift IDs, review activity and storage totals, and suspend or reactivate accounts. Suspension disables their public gifts and invalidates their account sessions.

## Running the local build

```sh
npm run build
npm start
```

The server binds to 127.0.0.1 on port 3000 by default. The production entry point is `backend/start.mjs`. Keep the backend, `src/lib/gifts.ts`, installed runtime dependencies, and both `.output/server` and `.output/public`. The browser and API must share an origin. The Node wrapper provides the API and published assets around Nitro’s SSR middleware.

Set variables in the server process environment. See `.env.example` for names. The application does not load that example file automatically.

| Variable | Purpose |
| --- | --- |
| GIFT_ORIGIN | Canonical browser origin including HTTPS and optional port, without a trailing slash. Set behind a reverse proxy. |
| GIFT_DATA | Persistent private directory for LevelDB and uploads. Defaults to `.gift-data`. Place outside the web root on a production host. |
| GIFT_ADMIN_ID | Account ID selected by the operator. Blank disables administration. |
| HOST and PORT | Bind address and port of the production Node listener. |

A local link points to the computer on which it was created. To send real gifts, deploy the Node service under a public HTTPS domain with persistent disk and publish from that domain. Forward all routes including `/api/` and byte-range requests. Allow uploads up to 80 MiB, preserve cookies and disable proxy caching of API responses. Keep the server behind a trusted proxy, with upload concurrency limits and abuse controls. Restrict filesystem access to the service account. Back up the whole data directory while writes are stopped. Do not expose the Vite development server or distribute local backups.


## Data and access

The local server uses a LevelDB store. It creates the data directory on the first API call. There are no SQL migrations to apply. The initial record format lives in `backend/core.ts` and the validated gift fields in `src/lib/gifts.ts`.

| Key prefix | Contents |
| --- | --- |
| account, email | Account records, scrypt password hashes, recovery-code digests, session versions and email index |
| gift, owns | Random 128-bit gift ID, account ownership index, editable and published snapshots, separate salted passkey hashes, publication revision and unlock count |
| file | Owner, detected type, size and creation date. Randomly named media resides in the private media directory. |
| session, rate | Digests of random session tokens, expiry times and server-side throttling counters |
| settings, audit | Publishing limits and logged suspension changes |

Account sessions last seven days. Access cookies for recipients last two hours and are bound to one gift revision. Publishing changes, archiving or unpublishing invalidates previous revision access. The server checks file ownership and membership in the authorized gift before streaming private content. Eight failed attempts trigger a ten-minute window per gift. An unlocked browser can still save media. A short PIN is unsuitable for highly sensitive content.

Up to 20 photos per gift are supported. Photos are downscaled in the browser to a maximum edge of 2200 pixels. In local mode, uploaded photos are limited to 12 MiB after compression, music to 25 MiB and video to 80 MiB. The backend checks file signatures. It does not transcode files or scan for malware. Unreferenced uploads become eligible for cleanup after 24 hours on an authenticated request. Published copies and other drafts can retain references. An account can store 500 MiB and 50 gifts by default. Uploads are buffered in memory. The backend is intended for one running process and needs a shared service and storage design before horizontal scaling.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:integration
npm run build:vercel
```

The integration test starts the production handler on a temporary local port and uses an isolated temporary store. It exercises two accounts, publishing, independent passkeys, file access, byte ranges, QR decoding, unpublished gifts, rate limits, recovery and admin authorization. The UI tests simulate media methods and exercise the builder, preview and recipient sequence. Browser codecs, iOS audio behavior and physical print scans still need testing on target devices.