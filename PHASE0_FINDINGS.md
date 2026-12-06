# Phase 0 — Discovery Findings: FCBS Digi Kuppiya

## 1. Stack & Tooling
- **Framework**: React 19.2.7 + Vite 8.1.1 (`@vitejs/plugin-react`)
- **CSS**: Tailwind CSS v4 via `@tailwindcss/vite` (no `tailwind.config.js`; design tokens + utilities live in `src/index.css`). Build target is the SPA.
- **Router**: `react-router-dom` 7.18.1, `BrowserRouter`, all routes in `src/App.jsx`
- **Backend/Auth/Storage**: Firebase (client SDK v12) — Auth, Firestore, Storage. `firebase-admin` v14 only in dev/migration scripts.
- **Deploy**: Vercel (SPA rewrite via `vercel.json`); `firebase.json` for rules/indexes.
- **Lint**: `oxlint`. Scripts: `dev`/`build`/`preview`/`lint`.
- Already installed & compatible with the landing page's needs: `framer-motion` ^12.42.2, `lucide-react` ^1.25.0, `react-router-dom` ^7.18.1, Tailwind v4.
- **Missing from existing site** (need to add for landing page): `date-fns`.

## 2. Routing & Guards (`src/App.jsx`)
| Path | Component | Guard |
|------|-----------|-------|
| `/` | `Login` | `PublicOnlyRoute` |
| `/login` | `Login` | `PublicOnlyRoute` |
| `/register` | `Register` | `PublicOnlyRoute` |
| `/forgot-password` | `ForgotPassword` | `PublicOnlyRoute` |
| `/setup` | `FirstTimeSetup` | logged-in mid-flow |
| `/dashboard/*` | `StudentLayout` | `ProtectedRoute` roles student/admin/super_admin |
| `/admin/*` | `AdminLayout` | `ProtectedRoute` roles admin/super_admin |
| `*` | → `/login` | fallback |

**LOGIN_ROUTE** = `/login`  
**SIGNUP_ROUTE** = `/register`

**Current `/` behavior**: renders `Login`. Logged-in users are redirected away by `PublicOnlyRoute` (admin→`/admin`, student→`/dashboard`). This must be preserved for logged-in users; the landing page becomes the public home for guests.

## 3. Auth / Session
- `src/services/firebase.js`: init from `VITE_FIREBASE_*` env vars; exports `auth`, `db`, `storage`.
- `src/contexts/AuthContext.jsx`: `onAuthStateChanged` + Firestore `users/{uid}` doc as source of truth. Exposes `user`, `userData`, `role` (default 'guest'), `isAdmin`, `isSuperAdmin`, `loading`, `needsProfileSetup`, `needsFaceVerification`, `refreshUserData`.
- Login supports email **or** registration number. Legacy users forced through password reset / first-time setup.
- `.env.local` contains real Firebase + Cloudinary + Groq keys (committed locally). **No `.env.example` exists** — needs to be created for new env vars (Facebook, etc.).

## 4. Where the Tools Live
- In-site tools: `src/components/tools/pdf/*`, `src/components/tools/writing/*` (MergePDF, SplitPDF, PDFToImage, ImageToPDF, CompressPDF, CitationGenerator, TextAnalyzer, TextSummarizer)
- `src/components/tools/ToolsRouter.jsx` maps tool IDs → components; legacy external tools (`qr`, `ai-humanizer`, `cv-maker`) go to `ToolViewer` (iframes).
- Routes: `/dashboard/tools` (ToolsHub) and `/dashboard/tools/:toolId` (ToolsRouter), both login-gated under `StudentLayout`.
- **External tool URLs** (from `ToolViewer.jsx` TOOLS_MAP):
  - CV Maker → `https://thanushdev.github.io/DigiSolutionsCV/`
  - QR Generator → `https://thanushdev.github.io/Qr-Genarater/`
  - AI Humanizer → `https://thanushdev.github.io/AI-Humanizer/`

## 5. Admin Panel & Mentors Data Source
- Admin mentors page: `src/pages/admin/MentorManager.jsx` at `/admin/mentors` (admin/super_admin only). CRUD via `getMentors`/`addMentor`/`updateMentor`/`deleteMentor` in `src/services/firestore.js` (Firestore `mentors` collection, ordered by `createdAt`).
- Mentor doc fields: `title`, `firstName`, `lastName`, `nickname`, `role`, `batch`, `department` ('bms'|'lcs'|'both'), `imageUrl`, `isOwner`, `createdAt`, `updatedAt`.
- `getMentorsByDepartment(department)` filters client-side for `department === dept || 'both'`, sorts owner-first then by `createdAt`.
- Student dashboard mentor slider: `src/components/dashboard/MentorsSection.jsx` uses `getMentors()` — this is the existing data source the landing-page Mentors section must reuse (one source of truth).
- Image uploads go to Cloudinary (`VITE_CLOUDINARY_CLOUD_NAME`/`VITE_CLOUDINARY_UPLOAD_PRESET`) via `uploadImageToCloudinary` in `src/services/auth.js`.

## 6. DB / Storage / Security Rules
- **Firestore collections**: `users`, `mentors`, `semesters`, `subjects`, `chapters`, `resources`, `quizzes`, `questions`, `attempts`, `comments`, `batchPermissions`, `exam_results`, plus `settings/`, `sponsored_ads`, `important_documents`.
- **`firestore.rules`**: reads generally require authentication; writes admin-only. `users` create-own/read-own-or-admin. `mentors` collection is **not explicitly matched** (falls under default-deny unless rules updated) — must add rules so public (logged-out) can read only public mentor fields, and only admins can write.
- **`storage.rules`**: `profiles/{userId}/**` read-authed/write-own; `resources/{chapterId}/**` read-authed/write-admin. Event images would need a new storage path + rule.
- **`firestore.indexes.json`**: existing composite indexes; events queries may need new indexes (`status`, `createdAt`).

## 7. Hosting & Env Handling
- Hosted on Vercel (SPA rewrite to `index.html`). Firebase Hosting config also present but not primary.
- Env vars are Vite `VITE_*` prefixed, read via `import.meta.env`. No `.env.example`; `.env.local` is local-only.
- Production console methods are suppressed in `main.jsx` when `import.meta.env.PROD`.

## 8. How Mentors Are Currently Loaded for the Student Dashboard
`src/components/dashboard/MentorsSection.jsx` calls `getMentors()` (Firestore `mentors`, ordered by `createdAt`) on mount, stores in local state, auto-rotates a single active card every 4s (author stays 10 min). The landing page Mentors section should consume the same `getMentors()` source.

## 9. BLOCKER: Landing Page ZIP Not Available
The Magic Patterns landing page ZIP (described in the brief: `src/r5V871RQYmfdFtXKJ1Crb1.frame/index.tsx`, `src/sRhsudR33rcp5tRbKMVF9j.prototype/index.css`, `components/data.ts`, etc.) is **not present** in this environment. I searched the workspace root, Downloads, and all accessible ZIPs — none contains the `*.frame` / `*.prototype` Magic Patterns structure.

This blocks:
- Phase 1 baseline screenshots (no design to screenshot)
- Phase 2 pixel-identical integration (cannot reproduce JSX/CSS I cannot see)

**Action needed**: Please provide the landing page ZIP (or extract its `src/r5V871RQYmfdFtXKJ1Crb1.frame/` and `src/sRhsudR33rcp5tRbKMVF9j.prototype/` contents into the workspace) so I can integrate it exactly as designed without altering any layout, spacing, colors, fonts, or animations.

All other Phase 0 discovery is complete and I am ready to proceed once the ZIP is available.
