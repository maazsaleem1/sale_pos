# Dressify — Complete Website Design Spec (All Screens)

**Purpose:** Home mockup ke **same theme** mein poori website design karo (AI / Figma / Cursor).  
Sirf home nahi — **har important screen** yahan defined hai.

**Brand:** DRESSIFY · Menswear · Pakistan (PKR)  
**POS:** `https://sale-pos-eta.vercel.app`  
**Also read:** `WEBSITE_MENU.md` · `WEBSITE_PRODUCT_DISPLAY.md` · `WEBSITE_ORDERS_REVIEWS.md`

---

## A) Locked visual system (from approved home)

Match the home frame exactly across every page.

| Token | Value | Use |
|-------|--------|-----|
| Page bg | `#F7F5F2` / `#F9F9F7` | Warm off-white everywhere |
| Surface | `#FFFFFF` | Cards, inputs, drawer |
| Ink | `#111111` | Logo, headings, primary buttons |
| Muted | `#6B6B6B` | Body, meta, placeholders |
| Line | `#E8E6E1` | Hairline borders |
| Sale red | `#E50010` | Sale badge + sale price |
| Soft panel | `#EFECE7` | Secondary surfaces |
| Success | `#16A34A` | Available / order OK |
| Radius L | `16–20px` | Hero, large cards |
| Radius M | `12–14px` | Product cards, inputs |
| Radius pill | `999px` | Primary CTAs |
| Shadow | soft, low (`0 8px 30px rgba(0,0,0,.06)`) | Cards float slightly |
| Display font | Sora / Syne / similar geometric | DRESSIFY, H1 |
| UI font | DM Sans | Nav, body, buttons |

**Buttons**

- Primary: solid black, white text, pill or soft-rect, medium weight  
- Secondary: white fill, thin black border  
- Ghost: text only  

**Badges on images**

- `Sale` → red pill, white text  
- `New` → white / soft pill, dark text  

**Motion (soft 3D, not gimmick)**

- Card hover: lift 4–6px + soft shadow  
- Optional micro tilt ≤4°  
- Drawer slide 280ms  
- Image crossfade on colour change  
- Stagger fade-up on grids  
- Respect `prefers-reduced-motion`

**Hard rules**

- No stock / “5 left” anywhere  
- No purple SaaS gradients  
- Brand name is hero-level on home; don’t bury it  
- Real product photos only (Cloudinary from POS)

---

## B) AI master prompt (whole site)

```text
Design the FULL Dressify menswear e-commerce website (Pakistan), not just the homepage.
Visual system MUST match this home style:
- Warm off-white bg #F7F5F2, black ink, sale red #E50010, soft rounded cards (14–16px),
  pill black CTAs, generous whitespace, soft shadows, editorial menswear photography.
- Soft 3D: subtle card lift/tilt, floating hero image, scroll fade-ups. No neon/purple.

Screens to design (desktop + mobile each):
1. Home (already referenced) — hero, New Arrival grid, Menswear Essentials banner, Featured, trust footer strip
2. Side menu drawer — nested: New Arrival, Mens → Tshirt → Dropshoulder / PlainTees / Printed Tshirt, Shirts, Pants, Trouser
3. Shop / collection — filter title, product grid, empty state
4. Product detail (PDP) — gallery, sale price, description, colour swatches, size chart (available vs crossed), qty, Add to bag, reviews
5. Cart — lines, qty, totals, checkout CTA, empty bag
6. Checkout — form (name, email, phone, address, COD/EasyPaisa) + order summary
7. Order success — order number, email confirmation note
8. Contact
9. 404 / empty search

Data comes from POS admin: prices, sale, description, sizes, colours, menu tree, new arrival, reviews.
Never show piece counts. Currency Rs.
```

---

## C) Global chrome (every page)

### Header (desktop)

```
[ DRESSIFY ]     Shop · New Arrival · Contact          [ search ] [ bag •n ] [ ☰ ]
```

- Logo left, wordmark bold  
- Center text links (underline on active)  
- Right: search, bag with count badge, menu opens drawer  

### Header (mobile)

```
[ DRESSIFY ]                    [ search ] [ bag ] [ ☰ ]
```

### Footer (all pages)

- Logo + one-liner  
- Shop / Bag / Checkout / Contact  
- Phone + email  
- Trust row: Cash on Delivery · Secure payments · Free shipping over Rs. 2,999  
- © year Dressify  

---

## D) Screen-by-screen design

---

### 1) HOME (approved reference)

Keep as designed:

1. **Hero** — large rounded photo; overlay or side stack: **DRESSIFY**, short support line, CTAs `Shop New Arrivals` + `Explore Mens`  
2. **New Arrival** — section title + “View all”; 4-up cards (2-up mobile) from `newArrival=true`  
3. **Menswear Essentials** — split banner (photo | copy + `Browse Mens Categories`)  
4. **Featured Pieces** — latest products grid  
5. **Trust strip** in footer area  

Card anatomy (reuse site-wide):

```
┌─────────────────────┐
│  [Sale]/[New]       │  badges top-left on image
│      IMAGE          │
├─────────────────────┤
│ Mens · Dropshoulder │  muted eyebrow (websiteCategory.pathLabel)
│ Product name        │  bold
│ ~~Rs. 2,000~~ Rs. 1,800 │  red if onSale
└─────────────────────┘
```

---

### 2) SIDE DRAWER (menu) — required

Full-height left panel, dim backdrop, close ✕.

```
MENU                              ✕
─────────────────────────────────
NEW ARRIVAL
MENS                            −
  Tshirt                        −
    Dropshoulder
    PlainTees
    Printed Tshirt
  Shirts                        +
    Casual shirts
    Formal shirts
  Pants                         +
    Cotton pants
    Denim jeans
  Trouser                       +
    Baggy Trouser
    Plain Trouser
─────────────────────────────────
Contact · Bag
```

| Click | Result |
|-------|--------|
| New Arrival | `/shop?newArrival=1` + close |
| Leaf (Dropshoulder) | `/shop?categorySlug=dropshoulder` + close |
| Parent + | expand/collapse |
| Parent “All” (optional) | `/shop?categorySlug=tshirt` (subtree) |

API: `GET /api/public/website-categories?shopId=`  
Details: `WEBSITE_MENU.md`

---

### 3) SHOP / COLLECTION

**Desktop**

```
Header
────────────────────────────────────
New Arrival          or  Mens › Tshirt › Dropshoulder
12 products
[ product grid 3–4 columns ]
────────────────────────────────────
Footer
```

**Mobile:** 2-column grid.

**States**

| State | UI |
|-------|-----|
| Loading | Soft skeleton cards (same radius/shadow) |
| Empty | Illustration + “No products in this category” + Browse all |
| Filtered | Show path breadcrumb from menu |

API:

- `?categorySlug=`  
- `?newArrival=true`  
- or all products  

---

### 4) PRODUCT DETAIL (PDP) — most important

**Desktop (2 columns)**

```
┌──────────────┬────────────────────────────┐
│              │  Mens › Tshirt › Dropshoulder
│   MAIN       │  PRODUCT NAME
│   IMAGE      │  [Sale]  ~~Rs. 2000~~  Rs. 1800
│   (rounded,  │
│    soft 3D   │  Description paragraph from admin
│    shadow)   │  (hide block if empty)
│              │
│  [thumbs]    │  COLOUR: Blue
│              │  (○ ○) swatches — click swaps main image
│              │
│              │  SELECT SIZE
│              │  [28][30][32][34]  [42][44] struck if unavailable
│              │  ← NO stock numbers
│              │
│              │  [ −  1  + ]     qty
│              │  [  ADD TO BAG  ]  full black pill
│              │
│              │  ▸ Delivery & payment
│              │  ▸ Returns
│              │
│              │  REVIEWS
│              │  list + write form
└──────────────┴────────────────────────────┘
```

**Mobile:** gallery on top, then same info stack.

**Behaviour (POS-driven)**

| UI | API field |
|----|-----------|
| Title | `name` |
| Eyebrow | `websiteCategory.pathLabel` or `productTypeLabel` |
| Description | `description` |
| Gallery | `images[]` max 4 · `imageUrl` |
| Sale | `onSale`, `saleLabel`, `priceBefore`, `priceAfter` |
| Colours | `colorOptions[]` → swatch `hex`, image `imageUrl` |
| Sizes | `sizeOptions[]` → `available` / `disabled` |
| New | `isNewArrival` optional badge |
| Reviews | public reviews GET/POST |

**Size chart UI**

- Available: selectable, selected = black border  
- Unavailable: opacity + line-through, not clickable  
- If sizes exist and none selected → block add, show “Select a size”

**Add to bag success:** toast or inline “Added · View bag”

---

### 5) CART / BAG

```
Shopping bag
────────────────────────────────
[img] Name
      Blue · 34
      Rs. 1,800
      [−] 1 [+]     Remove
────────────────────────────────
Subtotal          Rs. 1,800
Shipping (est.)   Rs. 249
────────────────────────────────
Total             Rs. 2,049
[ Proceed to checkout ]
```

**Empty bag**

- Soft illustration / empty state  
- “Your bag is empty”  
- CTA → Shop  

---

### 6) CHECKOUT

**Two columns desktop; stack mobile**

**Left — form**

| Field | Notes |
|-------|--------|
| Full name | required |
| Email | required (order email) |
| Phone | required |
| Shipping address | textarea, required |
| Payment | radio: **Cash on Delivery** / **EasyPaisa** |

**Right — sticky summary**

- Mini line items (thumb + name + size/colour + price)  
- Subtotal, shipping, total  
- Primary: **Place order**  

On success → Order success page with `orderNumber`.  
API: `POST /api/public/orders` (`WEBSITE_ORDERS_REVIEWS.md`).

**Validation errors:** red text under fields, same theme (no harsh bootstrap look).

---

### 7) ORDER SUCCESS

```
        ✓  (green soft circle)
  Thank you for your order
  Order # ORD-1796…
  Confirmation sent to email@…
  [ Continue shopping ]  [ View bag ]
```

Match email confirmation tone (`EMAIL_ORDER_TEMPLATE.md`).

---

### 8) CONTACT

Simple, branded — no clutter:

- Headline: Contact  
- Phone, WhatsApp, Email (tap-to-call / mailto)  
- Short hours / city line optional  
- Same header/footer  

---

### 9) SEARCH (overlay or page)

- Full-width search field under header or modal  
- Results = product cards filtered by `q` on products API  
- Empty: “No matches”  

---

### 10) 404

- Large DRESSIFY wordmark muted  
- “Page not found”  
- CTA → Home / Shop  

---

## E) Component library (design once, reuse)

| Component | Screens |
|-----------|---------|
| `SiteHeader` / `SiteFooter` | All |
| `MenuDrawer` | All (☰) |
| `ProductCard` | Home, Shop, Search |
| `ProductGrid` | Home, Shop |
| `SectionHeader` | title + View all |
| `SplitBanner` | Home essentials |
| `PdpGallery` | PDP |
| `ColorSwatches` | PDP |
| `SizeChart` | PDP |
| `PriceBlock` | Card, PDP, Cart |
| `QtyStepper` | PDP, Cart |
| `PrimaryButton` / `SecondaryButton` | All |
| `BadgeSale` / `BadgeNew` | Cards, PDP |
| `CartLine` | Cart, Checkout summary |
| `CheckoutForm` | Checkout |
| `ReviewList` / `ReviewForm` | PDP |
| `EmptyState` | Cart, Shop, Search |
| `TrustStrip` | Home, Footer |
| `SkeletonCard` | Loading |

---

## F) Admin → UI (don’t invent data)

| POS admin sets | Website must show |
|----------------|-------------------|
| Show on website | Only those products |
| Description | PDP body |
| Images (≤4) | Gallery |
| Online sale price | Sale badge + strike |
| Website sizes clicks | Size chart available/disabled |
| Website colours + photos | Swatches + image swap |
| Website menu leaf | Drawer path + shop filter |
| New Arrival toggle | Home strip + menu + badge |
| Approved reviews | PDP list |

---

## G) Screen checklist for AI / Figma

Deliver **desktop + mobile** frames for each:

- [ ] Home (done — use as style lock)  
- [ ] Side drawer open (nested menu expanded)  
- [ ] Shop — with category breadcrumb  
- [ ] Shop — empty  
- [ ] PDP — with sale, colours, mixed available sizes, description, reviews  
- [ ] PDP — size not selected error hint  
- [ ] Cart — with items  
- [ ] Cart — empty  
- [ ] Checkout — form + summary  
- [ ] Order success  
- [ ] Contact  
- [ ] Search results  
- [ ] 404  

---

## H) Copy snippets (consistent voice)

- Hero support: “Contemporary menswear built in heavyweight combed cotton and relaxed architectural cuts.”  
- Essentials: “Explore dropshoulder tees, crisp shirts, and relaxed trousers—synced with store inventory.”  
- Trust: “Cash on Delivery · Secure payments · Free shipping over Rs. 2,999”  
- Size hint: “Please select an available size”  
- Reviews: “Reviews appear after store approval.”  

---

## Goal

Poori storefront **ek hi home theme** follow kare — warm paper bg, black pills, sale red, soft floating cards — aur har flow (menu → shop → PDP → cart → checkout → success) POS admin data se driven ho, bina fake stock ke.
