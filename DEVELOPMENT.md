# Bolle med ost – Community, Om os og Administration

Run `npm start` in this folder and open <http://127.0.0.1:4173>.
Node.js 18+ is sufficient for the site and store tests; no npm dependencies are required.
Use the same address for every page so they share browser storage.
If PowerShell blocks `npm.ps1`, use `npm.cmd start`, `npm.cmd test`, and `npm.cmd run test:browser` instead.

- **Community:** choose a display name, post in three categories, search and sort conversations, comment, report content, and rate the three clearly labelled demo cafés. Each local member gets one editable rating per café.
- **Om os:** the BMO concept, values, and project/team information. Actual team names were not supplied; replace the project-group description when known.
- **Administration:** demo login **admin / bollemedost**. Approve, hide, restore, or permanently delete posts and comments; review reports; change titles and demo roles; block posting and rating; configure whole-word automatic filtering. `housekeeping.html` also opens this page.

Changes persist in `localStorage` under `bmo.community.v1`. The local profile uses `bmo.member.v1`. Administration login is kept in `sessionStorage` per tab. Open Community and Administration side by side to see moderation updates. A blocked member's existing content remains visible until moderated. Hiding a post hides its comments from Community without deleting them. Deleting a post also deletes its comments.

This is a **local functional prototype**, not a shared public service. Display names are not authenticated accounts; moderator roles are descriptive demo roles. Client-side admin credentials are intentionally visible and are not security. Do not use real private information. Public deployment requires a database, server-side authentication and authorization, sessions, and abuse protection. `server.js` only serves local static files.

The initial examples are demo content. To reset only this demo, remove `bmo.community.v1` and `bmo.member.v1` from this origin's local storage and `bmo.admin.v1` from session storage, then reload. Other browser data need not be cleared.

## Verification

`npm test` checks persistence, validation, filtering, reports, moderation, permission checks, blocking, rating updates, and deletion of related comments.

`npm run test:browser` checks real page flows in headless Chrome using Node's built-in WebSocket (Node 22+). It defaults to Chrome's standard Windows location; set `BMO_BROWSER` to another Chromium executable if needed. Screenshots are written to the system temporary directory. The test uses an isolated browser profile and an ephemeral HTTP port, leaving normal browser data untouched.

The shared navigation includes the three implemented pages. The original skeleton also linked to `statistics.html` and `map.html`, which are absent from this checkout; add those links in `shared.js` when those pages are integrated.
