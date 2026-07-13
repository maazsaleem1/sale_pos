# Local Market POS Implementation Plan

> **For agentic workers:** Implement task-by-task. Checkboxes track progress.

**Goal:** Multi-shop garments POS with Super Admin access control and bargain sales.

**Architecture:** Pages Router monolith, Auth.js, Mongoose, variant-level stock, manual payments.

**Tech Stack:** Next.js 16, JS, Tailwind v4, shadcn/ui, MongoDB, Mongoose, next-auth, Zod, bcryptjs

## Tasks

- [ ] Install deps + `.env.example`
- [ ] DB + all Mongoose models
- [ ] Auth.js + permissions + seed script
- [ ] Layouts (admin + shop) + login
- [ ] Admin shops / payments / access APIs + pages
- [ ] Brands, categories, products, variants, inventory
- [ ] POS + sales + invoice
- [ ] Dashboards + reports
