# Product CRUD, Sale Delete & Daily Expenses — Design Spec

**Date:** 2026-07-13  
**Status:** Approved (Approach 1 — Simple)  
**Parent:** `2026-07-13-local-market-pos-design.md`

## Goal

Shop owners can edit/delete products, view inventory, delete sales (with stock restore), and track multiple daily expenses (salary, tea, rent, etc.).

## Decisions

| Topic | Choice |
|---|---|
| Expense UI | Day page: pick date → list rows for that day → add many |
| Expense fields | Category + Title + Amount + optional Note |
| Sale delete | Delete sale + items; **return stock**; log `RETURN` movements |
| Sale edit | Out of scope (delete only) |
| Product delete | Cascade product + variants + stock movements; **block** if any `SaleItem` references the product |
| Product edit | Allowed for product fields + variant prices/stock metadata |
| Inventory | **One row per product** (not per variant). View opens variant stock detail; Edit updates product/variants and stock syncs automatically |

### Expense categories (fixed)

`SALARY` | `TEA` | `RENT` | `OTHER`

## Data model

### Expense (new collection)

```
shopId: ObjectId (required, indexed)
expenseDate: Date (day-only / start-of-day, required, indexed)
category: enum SALARY|TEA|RENT|OTHER (required)
title: string (required, trim)
amount: number (required, >= 0)
note: string (optional)
createdByUserId: ObjectId
timestamps: createdAt, updatedAt
```

Compound index: `{ shopId: 1, expenseDate: -1 }`

One document = one expense row. Multiple docs share the same `expenseDate` for “today’s list”.

## APIs

### Products

- `GET /api/products?id=` — get one product + variants  
- `PATCH /api/products` — update product (+ optional variant updates)  
- `DELETE /api/products?id=` — cascade delete if no sale items; else 409  

### Sales

- `DELETE /api/sales?id=` — restore stock per item, delete sale items + sale, create `RETURN` stock movements  

### Expenses (new)

- `GET /api/expenses?date=YYYY-MM-DD` — list for shop + day + day total  
- `POST /api/expenses` — create one row  
- `PATCH /api/expenses` — update one row (`id` + fields)  
- `DELETE /api/expenses?id=` — delete one row  

All shop-scoped by session `shopId`. Access gate unchanged.

## UI / routes

| Route | Behavior |
|---|---|
| `/products` | Add Edit + Delete actions |
| `/products/[productId]/edit` | Edit form (reuse create patterns) |
| `/inventory` | Keep as view + stock-in (already list format) |
| `/sales/[saleId]` | Add Delete button (confirm) |
| `/expenses` | Date picker (default today), table of rows, day total, add form, edit/delete per row |

Nav: add **Expenses** in shop AppShell (after Sales or before Reports).

i18n: English + Urdu keys for new labels.

## Product delete rules

1. If `SaleItem` exists for `productId` → reject with clear message (cannot delete sold product).  
2. Else delete `StockMovement` for variants → `ProductVariant` → `Product`.

## Sale delete rules

1. Load sale + items for shop.  
2. For each item: `$inc` variant `stockQuantity` by quantity; create `StockMovement` type `RETURN`.  
3. Delete `SaleItem`s then `Sale`.  
4. Atomic when replica set available; otherwise best-effort ordered ops with rollback notes in service.

## Out of scope

- Editing sale line items after create  
- Soft-delete / archive  
- Employee master list (title free-text is enough)  
- Recurring expenses  
- Expense attachments  
- Admin-level expense reports across shops  

## Success criteria

- Owner can edit product details and delete unused products  
- Owner can view inventory variants and stock-in  
- Owner can delete a sale and see stock restored on inventory  
- Owner can open Expenses, pick today, add multiple category/title/amount rows, see day total, edit/delete rows  
