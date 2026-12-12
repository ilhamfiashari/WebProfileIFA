# Postman collection

`WebProfileIFA-API.postman_collection.json` covers **part** of this API: 120 requests against roughly 330 routes, grouped by module — public content CRUD, the core of the thesis-supervision (bimbingan) portal, and basic site administration. It was written by hand early on and has not kept up with later modules.

**Not in the collection yet:** `admin-security`, `user-account` (student sessions/MFA), `roles` (including admin users and upload rules), `backups`, `seo`, `activity-logs`, `announcements`, `media`, `perwalian`, `perwalian-chatbot`, `quality-chatbot`, `plagiarism-checks`, `categories`, `tags`, `comments` and `translations`. **Only partly covered:** `thesis-students` (26 of 64 routes), `site-settings` (2 of 16, so no maintenance mode, SEO defaults or static-page overrides), `schedule-activities`, `course-materials`, `posts`, `site-users`, `feedback-reports` and `uploads`. The source of truth for the full route list is the controllers and `src/access-control.spec.ts`.

## Setup

1. Import `WebProfileIFA-API.postman_collection.json` into Postman (File → Import).
2. Open the collection's **Variables** tab and set `baseUrl` if you're not running the default local dev server (`http://localhost:3000/api`).
3. Run **Auth → Login (username/password)** once. Its test script reads `accessToken` from the response and writes it into the collection's `adminToken` variable — every admin-only request already sends this as a Bearer token, so nothing else needs configuring.

## Reading the collection

- Requests with `auth: noauth` (visible as "(public)" in most names, or a description explaining the trust model) need no token.
- A few "public" routes — the `thesis-students/me/*` self-service endpoints, `schedule-activities` self-booking, `feedback-reports` submission — aren't JWT-guarded at all in the backend. They're only ever reached through the frontend's own Next.js server (which has already checked the caller's site-user session cookie) because this API only binds to `127.0.0.1` in production. Don't expose this API directly to the internet without re-adding a check at this layer — see each module's folder description and `deploy/README.md`.
- Angle-bracket path segments (`<studentId>`, `<progressId>`, ...) are placeholders — replace with a real id from a preceding List/Get response.
- File-upload requests use `multipart/form-data`; attach a real file to the `file` (or `screenshot`) field before sending.

## Keeping it in sync

This collection is maintained by hand, not generated from OpenAPI — if you add, rename, or remove an endpoint, update the matching request here too (`postman/` is a plain JSON file, safe to hand-edit or regenerate).
