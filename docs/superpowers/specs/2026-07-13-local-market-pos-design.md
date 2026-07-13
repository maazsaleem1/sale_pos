# Local Market POS SaaS — Design Spec

**Date:** 2026-07-13  
**Status:** Approved (user requested fast implementation)  
**Approach:** Spec-faithful monolith (Approach A)

## Decisions

- Full MVP in one pass
- Next.js 16 **Pages Router** + **JavaScript** (TypeScript deferred)
- Auth.js / NextAuth Credentials (phone + password)
- Super Admin via `npm run seed` + env vars
- MongoDB + Mongoose; shadcn/ui; Zod
- No public signup, no Stripe, no cashier roles
- Manual monthly payment tracking only

## Architecture

One Next.js app with two UI shells:

- `/admin/*` — Super Admin
- Shop owner routes — `/dashboard`, `/pos`, `/products`, etc.
- `/api/*` — all data mutations/queries
- Session: `userId`, `role`, `shopId`, `status`
- Shop access gate: `accessStatus === ACTIVE` && `now <= accessEndDate`
- Every shop query filters by session `shopId`

## Data model

Collections: users, shops, shopPayments, brands, categories, products, productVariants, stockMovements, sales, saleItems.

Core chain: `Shop → Product → ProductVariant (stock) → SaleItem`

Sale stores `originalUnitPrice` + `finalUnitPrice`. Stock only on variants. Atomic `$inc` with `$gte`. Transactions when replica set available.

## Routes

Auth: `/login`, `/logout`  
Admin: `/admin/dashboard`, `/admin/shops`, `/admin/shops/create`, `/admin/shops/[shopId]`, `/admin/payments`, `/admin/access-control`  
Shop: `/dashboard`, `/pos`, `/products`, `/products/create`, `/inventory`, `/brands`, `/categories`, `/sales`, `/reports`, `/settings`

## UI notes

Product UI uses shadcn (not design-taste landing patterns). Login may use restrained branding. POS: left search/filters, right cart with bargain price.

## Out of scope (MVP)

TypeScript migration, App Router, online billing, multi-staff roles, returns UI beyond movement type, mobile native apps.
