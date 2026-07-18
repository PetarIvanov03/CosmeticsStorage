# CosmeticsStorage

A simple website for tracking Oriflame product inventory for resale. Plain HTML/CSS/JavaScript, no build step, hosted on GitHub Pages. Product and sales data are stored as JSON files in this repo (`data/products.json`, `data/sales.json`) and read/written through the GitHub REST API directly from the browser.

## How it works

- **App login** is a simple password gate (not real security, just a UI barrier) — see [Changing the password](#changing-the-password).
- **Data access** uses a GitHub fine-grained Personal Access Token (PAT), entered once per device and stored in that browser's `localStorage`. The token is never committed to source.
- Currency throughout the app is **EUR**.

## Generating a GitHub PAT

1. GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Repository access** → **Only select repositories** → choose `CosmeticsStorage`.
3. **Permissions** → **Contents** → **Read and write**. No other permissions are needed.
4. **Generate token** → copy it immediately (it's shown only once).
5. On your first visit to the site on a given device, you'll be prompted for the token after logging in. It's saved locally in that browser and won't be asked for again on that device.

If the token ever stops working (expired, revoked, or regenerated), the app will detect the failed request and send you back to the token setup screen.

## Changing the login password

Open `js/auth.js` and change the value of `APP_PASSWORD`:

```js
const APP_PASSWORD = "changeme";
```

This is a plain constant shipped in client-side JS — anyone with the token and repo access could read it. It exists only to keep the app from being opened accidentally, not as real security.

## Running locally for testing

This is a static site with no build step, but it must be served over HTTP (not opened as a `file://` path) for the GitHub API calls to work correctly in the browser. From the project root:

```
python -m http.server 8000
```

or, with Node:

```
npx serve .
```

Then open `http://localhost:8000` in your browser. You'll still need a valid GitHub PAT to load/save data, since even locally the app talks directly to the real repo on GitHub.

## Deploying

Push this repo to GitHub and enable **Settings → Pages**, serving from the `main` branch root. No build step is required.

## Notes

- Logging out clears only the app password session (`sessionStorage`) — the GitHub token stays saved on that device (`localStorage`), since it's per-device, not per-session.
- If you outgrow this (more users, real auth, concurrent-write conflicts), the `products.json` / `sales.json` schema is simple enough to migrate to Firebase/Supabase later without much pain.
