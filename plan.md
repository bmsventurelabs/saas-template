# BMS Core MVP

# Core Concept

> An AI-powered maintenance inbox for property managers.

Tenants send messages through WhatsApp or web chat, AI understands the issue, creates a maintenance ticket, and managers handle everything from one dashboard.

---

# How It Works

```txt id="s1p4hf"
Tenant Message
      ↓
AI Classifies Issue
      ↓
Ticket Created
      ↓
Manager Assigns Vendor
      ↓
Tenant Gets Updates
```

---

# Main Idea

Instead of property managers manually:

* reading WhatsApps
* creating tickets
* calling vendors
* tracking issues

…the system automates the operational flow.

---

# Core Features

* Realtime inbox
* AI ticket creation
* Ticket tracking
* Vendor assignment
* Property + tenant management

---

# Tech Stack

## Backend

* [Convex](https://www.convex.dev?utm_source=chatgpt.com)
* [Convex Auth](https://labs.convex.dev/auth?utm_source=chatgpt.com)

## Infrastructure

* [Cloudflare](https://www.cloudflare.com?utm_source=chatgpt.com) Workers
* Cloudflare R2

## Frontend

* React
* TanStack Start

---

# MVP Goal

> Turn tenant conversations into structured maintenance operations automatically.

## Stack

### Frontend

* React
* TanStack Start
* TailwindCSS
* Convex React client

### Backend

* [Convex](https://www.convex.dev?utm_source=chatgpt.com)

  * Database
  * Realtime sync
  * Backend functions
  * Scheduled jobs

### Auth

* [Convex Auth](https://labs.convex.dev/auth?utm_source=chatgpt.com)

  * Email/password
  * OTP/magic links
  * Multi-tenant org support

### Infrastructure

* [Cloudflare](https://www.cloudflare.com?utm_source=chatgpt.com)

  * Workers → WhatsApp/webhooks/API edge layer
  * R2 → file storage
  * Queues → async jobs/retries
  * AI Gateway → LLM routing/logging

---

# BMS Core MVP: AI Maintenance Inbox

## Core Concept
An AI-powered maintenance inbox for property managers. Tenants send messages (WhatsApp/Web), AI understands the issue, creates a ticket, and managers handle resolution from a single dashboard.

---

## Tech Stack
- **Frontend:** React, TanStack Start, **shadcn/ui**, TailwindCSS
- **Backend:** Convex (Database, Auth, Realtime, Actions)
- **Infrastructure:** Cloudflare Workers (Webhooks), R2 (Storage)
- **AI:** OpenAI/Anthropic via Convex Actions

---

## High-Level Flow
1. **Registration** → Collect name, email, and terms consent.
2. **Onboarding** → Force redirect to add Organization and Logo.
3. **Tenant Message** → Ingested via Cloudflare/Convex.
4. **AI Classification** → Extracts category, urgency, and summary.
5. **Ticket Creation** → Structured record stored in Convex.
6. **Manager Dashboard** → Realtime updates and vendor assignment.
7. **Resolution** → Status tracking and tenant notification.

---

## Implementation Roadmap
The detailed, step-by-step building process is managed in:
👉 **[phases.md](file:///Users/nmathaga/Documents/BMS/projects/bms-core/phases.md)**

Refer to `phases.md` for granular tasks and verification steps for each stage of the build.
