# BMS Core Development Phases

This document outlines the step-by-step roadmap for building the BMS Core MVP. Every phase is designed to be **small, incremental, and verifiable**.

---

## 🛠 Prerequisites
Before starting Phase 1, ensure the following environment variables are configured:
- `CONVEX_DEPLOYMENT`: Found in your Convex dashboard.
- `CONVEX_URL`: Your backend URL.
- `CONVEX_AUTH_SECRET`: Generate a 32-character string and add it to the Convex Dashboard -> Settings -> Environment Variables.

---

## Phase 1: Core Authentication (Manual Setup)
**Goal:** Establish secure user access using the manual Convex Auth setup flow.

### Tasks
- [ ] **1.1 Install Dependencies:** Run `pnpm add @convex-dev/auth @auth/core@0.37.0` in the web app.
- [ ] **1.2 Configure Keys:** 
    - Generate RS256 keys (Private Key & JWKS).
    - Add `JWT_PRIVATE_KEY` and `JWKS` to Convex Dashboard environment variables.
- [ ] **1.3 TSConfig Adjustments:** Set `"skipLibCheck": true` and `"moduleResolution": "Bundler"` in `tsconfig.json`.
- [ ] **1.4 Backend Configuration:**
    - [ ] **Create `convex/auth.config.ts`**: Configure with `process.env.CONVEX_SITE_URL`.
    - [ ] **Create `convex/auth.ts`**: Export `auth`, `signIn`, etc., using `convexAuth`.
    - [ ] **Create `convex/http.ts`**: Add `auth.addHttpRoutes(http)` to handle auth requests.
- [ ] **1.5 Enhanced Auth Schema:** 
    - Use `...authTables` in `convex/schema.ts`.
    - Extend `users` table with `firstName`, `lastName`, and `hasAcceptedTerms`.
- [ ] **1.6 Signup/Login UI (shadcn):** 
    - Create a signup form using **shadcn/ui** (Input, Label, Button, Checkbox).
    - Required fields: First Name, Last Name, Email, Password.
- [ ] **1.7 Auth Error Handling:** Implement Zod validation and display errors via shadcn toasts.
- [ ] **1.8 Frontend Provider:** Wrap the app in `ConvexAuthProvider` (from `@convex-dev/auth/react`).

### Verification (Test)
- [ ] Can I sign up with First Name and Last Name?
- [ ] Does the signup fail if I don't check the "Terms" checkbox?
- [ ] Does the `users` table in Convex show the new record with custom fields?
- [ ] Can I log out and log back in successfully?
- [ ] Are errors (e.g., "Invalid credentials") displayed in the UI?

---

## Phase 2: Multi-Tenancy & Forced Onboarding
**Goal:** Ensure all users belong to an organization and have a completed profile.

### Tasks
- [x] **2.1 Organization Schema:** Add an `organizations` table with `name` and `logoUrl`.
- [x] **2.2 User-Org Link:** Add `organizationId` to the `users` table.
- [x] **2.3 Onboarding Page (shadcn):** 
    - Create a `/onboarding` page.
    - Form to enter Organization Name.
    - Implement Logo Upload (integrating with Cloudflare R2 or Convex Files).
- [x] **2.4 Forced Redirect Logic:** 
    - Update Auth Guard: If a user is authenticated but `organizationId` is missing/null, **always** redirect them to `/onboarding`.
    - Block access to the main dashboard until an organization is created/joined.

### Verification (Test)
- [x] After a fresh signup, am I automatically redirected to `/onboarding`?
- [x] Can I try to navigate to `/dashboard` manually? (It should kick me back to `/onboarding`).
- [x] Can I successfully create an organization and upload a logo?
- [x] Once the organization is created, does the dashboard become accessible?

---

## Phase 3: Property & Unit Management
**Goal:** Define the physical assets the manager handles.

### Tasks
- [ ] **3.1 Properties Schema:** Create `properties` table (name, address, orgId).
- [ ] **3.2 Units Schema:** Create `units` table (name/number, propertyId, orgId).
- [ ] **3.3 Property CRUD (shadcn):** Build UI using shadcn Tables/Dialogs to add and list properties.
- [ ] **3.4 Unit CRUD (shadcn):** Build UI to add units to a specific property.

### Verification (Test)
- [ ] Can I add "Bluebell Apartments"?
- [ ] Can I add "Unit 101" to Bluebell?
- [ ] Are these records correctly scoped to my `organizationId`?

---

## Phase 4: Tenant Onboarding
**Goal:** Link people to the physical units.

### Tasks
- [ ] **4.1 Tenants Schema:** Create `tenants` table (name, email, phone, unitId, orgId).
- [ ] **4.2 Tenant Directory (shadcn):** Build a searchable list of tenants using shadcn Data Table.
- [ ] **4.3 Assignment Logic:** UI to "Move In" a tenant to a specific unit.

### Verification (Test)
- [ ] Can I create a tenant "John Doe" and assign him to "Unit 101"?
- [ ] Does the "Unit 101" view show John Doe as the current resident?

---

## Phase 5: AI Message Ingestion (The "Inbox")
**Goal:** Receive raw messages and prepare them for processing.

### Tasks
- [ ] **5.1 Messages Schema:** Create `messages` table (text, sender, timestamp, orgId).
- [ ] **5.2 Mock Ingest Function:** Create a Convex mutation to manually "simulate" an incoming WhatsApp/Web message.
- [ ] **5.3 Realtime Inbox UI (shadcn):** Build a scrolling feed of messages using shadcn ScrollArea and Cards.

### Verification (Test)
- [ ] When I run the "simulate" function, does the message appear instantly in the UI?

---

## Phase 6: AI Ticket Extraction
**Goal:** Use LLMs to turn messages into structured work.

### Tasks
- [ ] **6.1 Tickets Schema:** Create `tickets` table (title, category, priority, status, messageId, orgId).
- [ ] **6.2 AI Action:** Implement a Convex Action that calls OpenAI/Anthropic to parse a message.
- [ ] **6.3 Ticket Creation Logic:** Automatically trigger the AI Action on new messages and save the resulting ticket.

### Verification (Test)
- [ ] Send message: "My sink is leaking!"
- [ ] Does a ticket get created with `category: Plumbing`?

---

## Phase 7: Ticket Lifecycle & Vendor Assignment
**Goal:** Manage the resolution of issues.

### Tasks
- [ ] **7.1 Vendor Directory:** Add a `vendors` table and shadcn UI.
- [ ] **7.2 Assignment UI:** shadcn Combobox/Select to assign a vendor to a ticket.
- [ ] **7.3 Status Transitions:** Implement logic to move tickets through `open` -> `assigned` -> `resolved`.

### Verification (Test)
- [ ] Can I assign a vendor to a ticket?
- [ ] Does the status update correctly?

---

## Phase 8: Premium Polish & Final Polish
**Goal:** Final aesthetic and UX pass.

### Tasks
- [ ] **8.1 shadcn Theme Customization:** Finalize the color palette and typography.
- [ ] **8.2 Transitions:** Add page transitions (Framer Motion) and shadcn Skeleton loaders.
- [ ] **8.3 Mobile Optimization:** Ensure the shadcn layout is responsive.

### Verification (Test)
- [ ] Does the app feel fast and professional?
- [ ] Is the mobile experience seamless?
