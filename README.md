# Market POS (MongoDB)

Multi-shop POS for local garment markets. Super Admin creates shops and controls monthly access. Shop owners manage inventory and sell with bargaining.

## Stack

- Next.js 16 (Pages Router) + JavaScript
- Tailwind CSS + shadcn/ui
- MongoDB + Mongoose
- NextAuth (Credentials)
- Zod

## Setup

1. Install MongoDB locally **or** set an Atlas URI in `.env.local`.

2. Copy env and edit if needed:

```bash
copy .env.example .env.local
```

3. Install and seed Super Admin:

```bash
npm install
npm run seed
```

Default Super Admin (from `.env.local`):

- Phone: `03000000000`
- Password: `admin1234`

4. Run:

```bash
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login).

## Access flow

1. Super Admin logs in → creates shop + owner login  
2. Records payment → activates access  
3. Shop owner logs in → brands / products / inventory / POS  
4. If access blocked or expired, shop sees: *Your POS access is currently disabled. Please contact admin.*

## Important routes

| Role | Routes |
|------|--------|
| Admin | `/admin/dashboard`, `/admin/shops`, `/admin/payments`, `/admin/access-control` |
| Shop | `/dashboard`, `/pos`, `/products`, `/inventory`, `/sales`, `/reports` |

## Website (Dressify) integration

Public catalog API for the clothing website (replace Firebase products):

- Guide for website repo: [`WEBSITE_INTEGRATION.md`](./WEBSITE_INTEGRATION.md)
- Product UI (sizes / colours / Sale / description): [`WEBSITE_PRODUCT_DISPLAY.md`](./WEBSITE_PRODUCT_DISPLAY.md)
- Product type filter chips (Tshirt / Pants / custom Other): [`WEBSITE_PRODUCT_TYPES.md`](./WEBSITE_PRODUCT_TYPES.md)
- Online orders + reviews: [`WEBSITE_ORDERS_REVIEWS.md`](./WEBSITE_ORDERS_REVIEWS.md)
- Order confirmation email (EmailJS HTML): [`EMAIL_ORDER_TEMPLATE.md`](./EMAIL_ORDER_TEMPLATE.md)
- Website nested menu (Mens → Tshirt → …): [`WEBSITE_MENU.md`](./WEBSITE_MENU.md)
- Full website design / AI brief (theme, 3D motion, PDP, checkout): [`WEBSITE_DESIGN_BRIEF.md`](./WEBSITE_DESIGN_BRIEF.md)
- Size measurement guide (admin charts → PDP table): [`WEBSITE_SIZE_GUIDE.md`](./WEBSITE_SIZE_GUIDE.md)
- Product images (admin upload → Cloudinary → website): [`WEBSITE_IMAGES.md`](./WEBSITE_IMAGES.md)
- Endpoints: `/api/public/products`, `/api/public/categories`, `/api/public/product-types`, `/api/public/orders`, `/api/public/reviews`

## Notes

- Stock lives on `productVariants`, not products.
- Bargaining stores `originalUnitPrice` and `finalUnitPrice` on sale lines.
- Stock deduction uses atomic `$inc` with `$gte` quantity check.
- No public signup and no online billing.
