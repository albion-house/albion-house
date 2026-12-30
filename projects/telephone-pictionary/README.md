# Telephone Pictionary

A browser-based party game for groups of three or more. Play the tabletop version using pencils and paper, or choose the smartphone mode to create/join a shared room. Every player writes a phrase on the first turn; players alternate drawing and guessing simultaneously, pass around a circular seating order, then narrate their original story backwards. The host can arrange seating with a drag handle or move buttons before starting; every client sees the same order. The default is one trip around the circle; alternative turn counts are under Game options. Smartphone rooms also support live emoji reactions.

## Run and develop

Requires Node 22.13+ (Node 24 recommended) and Bash. There are no external dependencies.

```sh
npm test
npm run dev
```

The local demo starts on port 3000, using an in-memory SQLite database initialized from `drizzle/0000_rooms.sql` (rooms disappear when the process stops). To test with multiple phones, point them at the same local preview server over a trusted network. A browser has a saved seat; use a different browser profile/private window for each additional player if using one machine.

```sh
npm run build
npm run validate
```

The build copies the self-contained ES module Worker, Sites manifest and migration into `dist/`. The Worker serves the HTML/CSS/JS and SVG/PNG icon assets at the root and uses a D1 binding named `DB` for shared rooms. It includes no credentials. The database is provisioned by the host; build output and local databases should remain untracked. The automated tests emulate D1 with in-memory SQLite and exercise multiplayer rounds, reveal ordering, authorization, reactions, and invitations, plus title/modes and icon resources.

## Hosting

The currently deployed edition is hosted with ChatGPT Sites Cloudflare Workers and D1. The authoritative live Site remains at https://pass-it-on-party.matadorian-gray.chatgpt.site/ (account-free). Existing Sites deployments use their configured project identity and binding. For independent hosting, configure a new D1 database as `DB` and apply `drizzle/0000_rooms.sql` before deployment. Preserve existing migrations and API compatibility.

For responsive UI development, open /__viewport-test on the local dev server to test three phone-sized frames (320, 390, and 430 CSS pixels). This harness is not included in the published Worker.

No real room contents, API keys, tokens or account credentials belong in the source tree. Keep any new deployment credentials in the hosting provider's secure settings.
