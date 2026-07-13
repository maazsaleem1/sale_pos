# Product / Inventory / Sale Delete / Expenses — Plan

> **For agentic workers:** Implement task-by-task. Checkboxes track progress.

**Goal:** Product edit/delete, inventory one-line-per-product with view/edit, sale delete with stock restore, daily multi-row expenses.

**Architecture:** Extend existing Mongoose services + Pages API; new Expense collection; inventory groups variants by productId.

**Tech Stack:** Next.js Pages Router, Mongoose, Zod, existing AppShell/i18n.

## Files

- `src/models/Expense.js` (new)
- `src/services/expense.service.js`, extend `product.service.js`, `sale.service.js`
- `src/schemas/index.js` — update/expense schemas
- APIs: products PATCH/DELETE/GET id, sales DELETE, expenses CRUD, inventory grouped GET
- Pages: products edit/actions, inventory list+detail, sales delete, expenses
- AppShell nav + i18n

## Tasks

- [ ] Expense model/schema/service/API/page
- [ ] Product get/update/delete + edit UI + list actions
- [ ] Sale delete + stock restore
- [ ] Inventory grouped list + view/edit pages
- [ ] Nav + i18n
