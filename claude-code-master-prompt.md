# CosmeticsStorage — Claude Code Master Prompt (Unattended)

Project: a website for tracking Oriflame product inventory for resale.
Repo: https://github.com/PetarIvanov03/CosmeticsStorage
Hosting: GitHub Pages (static site, no backend)

## How to run this (unattended, single command)

```
claude --model claude-fable-5 -p "Act on the file claude-code-master-prompt.md in this repo. Execute every phase in order, end to end, without stopping to ask me questions. Do not run any git commands (no init, add, commit, push) — only create and edit files." --dangerously-skip-permissions
```

If Fable 5 isn't available on your plan, fall back to:
```
claude --model claude-opus-4-8 -p "Act on the file claude-code-master-prompt.md ..." --dangerously-skip-permissions
```

Notes on the command itself:
- `--dangerously-skip-permissions` removes all confirmation prompts so it can run fully unattended — Anthropic's own guidance is to only use this in an isolated/sandboxed checkout, since there's no human in the loop to catch a bad edit. Worth running this on a clone/branch rather than your only copy, so git stays your undo button.
- No git commands are included anywhere below on purpose — you handle commit/push/enabling Pages yourself.

---

## Architecture (context, not an instruction to execute)

- Plain HTML/CSS/JavaScript, no framework, no build step — simplest fit for GitHub Pages.
- Data (products + sales log) lives as JSON files in the repo itself (`data/products.json`, `data/sales.json`), read/written through the GitHub REST API (Contents API).
- Authentication to the GitHub API: a **fine-grained Personal Access Token (PAT)**, scoped only to the `CosmeticsStorage` repo, Contents: Read and write permission only. The token is never hardcoded in source — it's entered once by the user through the app's UI and kept in that browser's `localStorage`.
- Login to the app itself: a simple password, hardcoded as a constant in JS (a UI gate, not real security).
- Currency: EUR.

### How to generate the GitHub PAT (manual step, not part of the Claude Code task)
1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
2. Repository access → Only select repositories → `CosmeticsStorage`
3. Permissions → Contents → Read and write
4. Generate → copy the token (shown only once)
5. On first visit to the site on each device, enter the token in the setup screen — it stays saved locally on that device.

---

## PHASE 1 — Project structure and login screen

Build a static site (HTML/CSS/vanilla JS, no build tools, no framework) for GitHub Pages, in the current directory (the repo already exists). Do not run git commands — only create/edit files.

Create the initial project structure:
- `index.html` — main page (will contain the login screen + main app, toggled by showing/hiding sections)
- `css/style.css` — base styles, mobile-responsive (used on both phone and laptop)
- `js/auth.js` — password login logic
- `js/app.js` — main entry point, initializes the app
- `data/products.json` — empty array `[]` to start
- `data/sales.json` — empty array `[]` to start

Login screen requirements:
- A simple form with one password field and a "Login" button
- The password is compared against a constant in `js/auth.js` (e.g. `const APP_PASSWORD = "changeme"`)
- Wrong password → error message
- Correct password → save a flag in `sessionStorage` (not `localStorage`, so it re-prompts after the browser closes) and show the main app
- Design: clean, pleasant, pink/white color palette (Oriflame branding is typically pink/gold), mobile-friendly

Don't implement the GitHub API logic or product features yet — just the structure and login flow.

---

## PHASE 2 — GitHub API integration (reading/writing data)

Building on Phase 1 (login screen already exists).

Create `js/github-api.js` to read and write `data/products.json` and `data/sales.json` directly in the repo `PetarIvanov03/CosmeticsStorage`, branch `main`, via the GitHub REST API (Contents API).

1. A token setup screen (shown ONLY if no token is saved in `localStorage`, right after a successful login):
   - Input field for a Personal Access Token
   - Short note under the field: "This token is stored only in this browser and never shared"
   - "Save" button — tests the token with a simple GET request to the repo before saving it (to confirm it's valid), then stores it in `localStorage` under key `gh_pat`
   - If the token is invalid — show an error and don't let the user proceed

2. `getFile(path)` — GET request to
   `https://api.github.com/repos/PetarIvanov03/CosmeticsStorage/contents/{path}`
   with header `Authorization: Bearer {token}`, decode the base64 content, parse the JSON, return both the data AND the file's `sha` (needed for updates)

3. `saveFile(path, dataObject, sha, commitMessage)` — PUT request to the same endpoint, sending base64-encoded `JSON.stringify(dataObject)`, along with the current `sha` (to avoid a 409 conflict) and a commit message

4. Error handling: if the token is expired/invalid or lacks permissions, show a clear message to the user (not just `console.error`) and redirect to the token setup screen

5. Add a simple loading indicator while waiting for API responses (requests take time)

Don't touch the login logic from Phase 1 — add this as a separate module that `app.js` will use.

---

## PHASE 3 — Product management (CRUD + search/filter)

Building on Phases 1–2 (login, GitHub token setup, and `js/github-api.js` with `getFile`/`saveFile` already exist).

Implement the main inventory screen in `js/products.js`.

Product model:
```
{
  id: string,          // unique id, e.g. Date.now() + random
  name: string,
  category: string,
  productUrl: string,  // link to the product on Oriflame, optional
  quantity: number,
  costPrice: number,    // cost in EUR
  sellPrice: number,     // selling price in EUR
  createdAt: string,    // ISO date
  updatedAt: string     // ISO date
}
```

Functionality:
1. On app load — call `getFile('data/products.json')`, display the product list, keep the `sha` in memory for later `saveFile` calls
2. Show products as cards/table (responsive for mobile): name, category, quantity, cost price, sell price, link (if `productUrl` exists — a clickable "View product" link)
3. Add-product form (modal or separate section) with all fields above, with validation (required: name, quantity, sell price)
4. Edit an existing product — pre-filled form
5. Delete a product — with confirmation ("Are you sure?")
6. Search by product name (text field, live filtering)
7. Filter by category (dropdown, generated dynamically from existing categories)
8. On every change (add/edit/delete) — call `saveFile` to push the new data to the repo, update the local `sha` after a successful write
9. Clear "saving..." / "saved" indicator on every action

Design: stay consistent with the pink/white palette from the login screen.

---

## PHASE 4 — Sales and sales history

Building on Phases 1–3 (product management with inventory already exists).

Add sales functionality in `js/sales.js`.

Sale model (saved to `data/sales.json`):
```
{
  id: string,
  productId: string,
  productName: string,       // copy of the name, in case the product is later deleted
  quantitySold: number,
  sellPriceAtSale: number,   // price at the time of sale, in EUR
  totalAmount: number,       // quantitySold * sellPriceAtSale
  date: string               // ISO date
}
```

Functionality:
1. A "Sell" button on each product in the Phase 3 list
2. On click — a small form/modal: quantity sold (default 1, can't exceed current stock), confirmation
3. On confirm:
   - decrease the product's `quantity` by the sold amount
   - update `products.json` (`saveFile`)
   - add a new entry to `sales.json` (`getFile` + `saveFile` for the sales file)
4. Create a separate "Sales History" tab/section:
   - table of all sales, sorted by date (newest first)
   - filter by product (dropdown) and by date range (from - to)
   - summary at the top: total units sold and total revenue for the currently filtered period
5. Navigation between "Inventory" and "Sales History" — simple tabs at the top of the page

Design: consistent with the rest of the app.

---

## PHASE 5 — Final polish

Building on Phases 1–4 (everything is in place: login, GitHub token setup, inventory CRUD, sales, and sales history).

Do a final review and polish pass:

1. Check the responsive design on all screens — this will mostly be used on a phone, so buttons, forms, and tables need to be finger-friendly (not too small); tables should scroll horizontally on small screens instead of breaking the layout
2. Add a simple loading spinner/overlay for every GitHub API request (it might currently be scattered across different places — consolidate into one shared component)
3. Handle loss of internet connection — a clear "No connection, please try again" message instead of a broken UI
4. Add a visible "Logout" button — clears the `sessionStorage` password flag (but does NOT delete the GitHub token from `localStorage`, since that's per-device)
5. Create a `README.md` with short instructions: how to generate a GitHub PAT (fine-grained, Contents read/write only, scoped to this repo), how to change the login password (which constant, in which file), how to run the site locally for testing
6. Final pass on color scheme and typography for consistency

Don't touch the data in `data/products.json` or `data/sales.json` — code only.

---

## Notes

- If anything in an earlier phase needs revisiting once a later phase reveals an issue, fix it in place rather than leaving it broken.
- Git operations (commit, push, enabling GitHub Pages from Settings → Pages) are done manually by the repo owner — intentionally excluded from every phase above.
- If you later want more security or more devices/users, storage can migrate to Firebase/Supabase — the `products.json`/`sales.json` schema is simple enough that the migration won't be painful.
