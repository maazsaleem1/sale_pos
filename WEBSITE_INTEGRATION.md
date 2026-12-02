# Dressify / Website ↔ POS Integration Guide

Yeh document **website (Dressify) codebase** ke liye hai.  
Goal: Firebase catalog hatao, products/categories **Market POS MongoDB public API** se lo.

POS side already ready hai. Website pe sirf data source badalna hai.

---

## 1. Kya change karna hai (summary)

| Pehle (Firebase) | Ab (POS) |
|---|---|
| Firestore products / categories | `GET /api/public/products` + `/api/public/categories` |
| Firebase Auth for catalog reads | **Nahi chahiye** — public GET, no login |
| Firebase Storage images | POS product `images[]` URLs (CDN / Cloudinary / old Storage URLs OK) |
| Local/mock product JSON | Remove — live POS stock + prices |

**Abhi scope:** catalog only (list, detail, filters, stock/price display).  
**Baad mein:** online order write-back POS pe (alag task).

---

## 2. Env vars (website `.env`)

```env
# POS deployment base URL (no trailing slash)
NEXT_PUBLIC_POS_API_URL=https://YOUR-POS-DOMAIN

# Shop ObjectId — POS → Settings → Shop ID (Copy)
NEXT_PUBLIC_POS_SHOP_ID=68xxxxxxxxxxxxxxxxxxxxxxxx
```

Local example:

```env
NEXT_PUBLIC_POS_API_URL=http://localhost:3000
NEXT_PUBLIC_POS_SHOP_ID=your_shop_object_id
```

---

## 3. Public API endpoints

Base: `{NEXT_PUBLIC_POS_API_URL}`

Auth: **none**  
CORS: POS pe enabled. Production pe POS env:

```env
PUBLIC_WEBSITE_ORIGINS=https://your-dressify-domain.com,http://localhost:3001
```

### 3.1 List products

```http
GET /api/public/products?shopId={SHOP_ID}
GET /api/public/products?shopId={SHOP_ID}&productType=Tshirt
GET /api/public/products?shopId={SHOP_ID}&categoryId={CATEGORY_ID}
GET /api/public/products?shopId={SHOP_ID}&q=shirt
GET /api/public/products?shopId={SHOP_ID}&limit=50
GET /api/public/product-types?shopId={SHOP_ID}
```

**Response:**

```json
{
  "shop": {
    "id": "...",
    "name": "Shop Name",
    "marketName": "Market"
  },
  "count": 2,
  "products": [
    {
      "id": "65f...",
      "name": "Cotton Shirt",
      "articleNo": "CS-01",
      "description": "Soft cotton. Regular fit.",
      "images": ["https://.../img1.jpg"],
      "imageUrl": "https://.../img1.jpg",
      "price": 2500,
      "priceBefore": 3000,
      "priceAfter": 2500,
      "onSale": true,
      "saleLabel": "Sale",
      "posSalePrice": 3000,
      "onlineSalePrice": 2500,
      "category": { "id": "...", "name": "Shirts" },
      "brand": { "id": "...", "name": "Nike" },
      "hasColor": true,
      "hasSize": true,
      "colors": ["Blue", "White"],
      "websiteSizes": ["M", "L"],
      "sizes": ["M", "L"],
      "sizeOptions": [
        { "size": "S", "available": false, "disabled": true },
        { "size": "M", "available": true, "disabled": false },
        { "size": "L", "available": true, "disabled": false },
        { "size": "XL", "available": false, "disabled": true },
        { "size": "XXL", "available": false, "disabled": true }
      ],
      "inStock": true,
      "variants": [
        {
          "id": "65f...",
          "color": "Blue",
          "size": "M",
          "available": true,
          "disabled": false,
          "price": 2500
        }
      ],
      "updatedAt": "2026-05-01T10:00:00.000Z"
    }
  ]
}
```

**Rules:**
- Sirf `showOnWebsite: true` + active products aate hain.
- `price` / `priceAfter` = online price agar set hai, warna POS listed sale price.
- `onSale` + `priceBefore` jab online price listed se **kam** ho → website pe **Sale** + strike before price.
- `sizeOptions` admin clicks se aata hai (`websiteSizes`) — **piece/stock count website pe mat dikhao**.
- `disabled: true` → cross / off; `available: true` → selectable.
- `colorOptions` / `websiteColors`: har colour `name` + `hex` + `imageUrl` — website pe COLOR swatch click → us colour ki image.
- `description` website PDP pe dikhao.

**Full UI guide for Multikart:** [`WEBSITE_PRODUCT_DISPLAY.md`](./WEBSITE_PRODUCT_DISPLAY.md)

### 3.2 Single product

```http
GET /api/public/products?shopId={SHOP_ID}&id={PRODUCT_ID}
```

```json
{
  "shop": { "id": "...", "name": "..." },
  "product": { "...same product object..." }
}
```

### 3.3 Categories (website pe jo products online hain)

```http
GET /api/public/categories?shopId={SHOP_ID}
```

```json
{
  "shop": { "id": "...", "name": "..." },
  "count": 3,
  "categories": [
    { "id": "...", "name": "Shirts", "productCount": 8 }
  ]
}
```

### 3.4 Errors

| Status | Meaning |
|---|---|
| `400` | `shopId` missing / invalid |
| `403` | Shop access blocked / expired |
| `404` | Shop or product not found |
| `405` | Method not GET |

Body shape: `{ "error": "message" }`

---

## 4. Website repo changes (actual)

Dressify / Multikart pe yeh already add / change ho chuka hai:

```text
helpers/pos/pos-api.js              # fetchPosProducts / fetchPosProduct / fetchPosCategories
helpers/pos/mapPosProduct.js        # POS → Multikart UI shape
helpers/firebase/inventoryService.js # ab POS call karta hai (purane page imports same)
Shop list category filter            # POS categoryId use karti hai
.env.example + WEBSITE_INTEGRATION.md
```

**Website `.env.local` (project root):**

```env
NEXT_PUBLIC_POS_API_URL=http://localhost:3000
NEXT_PUBLIC_POS_SHOP_ID=your_shop_object_id
```

Production pe `NEXT_PUBLIC_POS_API_URL` ko POS domain se replace karo.  
Shop ID: POS → Settings → Copy.

Phir website pe: `npm run dev`

**Note:** sirf catalog (products/categories) POS se hai. Orders / cart / reviews / contact / sliders abhi Firebase pe reh sakte hain.

### Netlify production (`dressifyclothing.com`)

Site abhi **Netlify Drop** se deploy hoti hai. POS catalog ke liye:

1. Netlify → **Environment variables** → add:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_POS_API_URL` | POS live URL (e.g. `https://your-pos.vercel.app`) — **not** `localhost` |
| `NEXT_PUBLIC_POS_SHOP_ID` | `6a54e5cc233ddea89b76662c` (Dressify Clothing) |

2. **Rebuild + redeploy** website (env bake hoti hai build time pe `NEXT_PUBLIC_*` ke liye).  
   Netlify Drop static zip se deploy ho to pehle local/CI pe env set karke build lo, phir upload — warna vars apply nahi hongi.

3. POS pe CORS allow:

```env
PUBLIC_WEBSITE_ORIGINS=https://dressifyclothing.com,https://www.dressifyclothing.com
```

4. POS pe product: **Show on website** ON + images.

Local test: website `.env.local` → `http://localhost:3000` + same Shop ID.

### Reference helpers (`helpers/pos/pos-api.js`)

```js
const BASE = process.env.NEXT_PUBLIC_POS_API_URL;
const SHOP_ID = process.env.NEXT_PUBLIC_POS_SHOP_ID;

function buildUrl(path, params = {}) {
  const url = new URL(path, BASE);
  url.searchParams.set("shopId", SHOP_ID);
  Object.entries(params).forEach(([k, v]) => {
    if (v != null && v !== "") url.searchParams.set(k, String(v));
  });
  return url.toString();
}

export async function fetchPosProducts({ categoryId, q, limit } = {}) {
  const res = await fetch(
    buildUrl("/api/public/products", { categoryId, q, limit }),
    { next: { revalidate: 60 } }, // or cache: "no-store" for always-live stock
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `POS products failed (${res.status})`);
  }
  return res.json(); // { shop, count, products }
}

export async function fetchPosProduct(productId) {
  const res = await fetch(
    buildUrl("/api/public/products", { id: productId }),
    { next: { revalidate: 30 } },
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `POS product failed (${res.status})`);
  }
  return res.json(); // { shop, product }
}

export async function fetchPosCategories() {
  const res = await fetch(buildUrl("/api/public/categories"), {
    next: { revalidate: 120 },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `POS categories failed (${res.status})`);
  }
  return res.json(); // { shop, count, categories }
}
```

### Example mapper (Firebase shape → keep old UI)

Agar purane components Firebase fields expect karte hain, ek thin adapter rakho:

```js
export function mapPosProductToUi(p) {
  return {
    id: p.id,
    title: p.name,
    name: p.name,
    description: p.description || "",
    price: p.price,
    images: p.images?.length ? p.images : ["/placeholder-product.png"],
    image: p.images?.[0] || "/placeholder-product.png",
    categoryId: p.category?.id || null,
    categoryName: p.category?.name || "",
    brand: p.brand?.name || "",
    colors: p.colors || [],
    sizes: p.sizes || [],
    inStock: p.inStock,
    stock: p.stockTotal,
    variants: (p.variants || []).map((v) => ({
      id: v.id,
      color: v.color,
      size: v.size,
      stock: v.stock,
      price: v.price,
    })),
  };
}
```

Phir pages mein:

```js
const { products } = await fetchPosProducts();
const items = products.map(mapPosProductToUi);
```

---

## 5. Firebase / purana kam — kya hataana hai

Website repo mein search karke remove / replace karo:

### Hatao / disable

- `firebase` / `firebase/app` / `firebase/firestore` / `firebase/storage` catalog reads
- `getDocs`, `collection("products")`, `onSnapshot` for catalog
- Seed/mock product arrays jo temporary Firebase replacement the
- Hardcoded product JSON files (agar ab POS se aa rahe hain)
- Env: `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`, Firestore rules jo sirf catalog ke liye the

### Rakh sakte ho (agar alag use ho)

- Firebase Auth (agar website login/customers pe use ho) — **catalog se alag**
- Analytics / messaging — optional
- Purani Storage image URLs — POS `images[]` mein paste kar ke reuse OK

### Typical files to touch

```text
# search keywords in website repo:
firebase
firestore
collection("products")
getProducts
useProducts
firebaseConfig
```

Har product list / PDP / category page pe Firebase call → `fetchPos*` se replace.

---

## 6. UI checklist (website)

- [ ] Home / shop grid → `fetchPosProducts`
- [ ] Category filter → `categoryId` query ya client filter on `product.category.id`
- [ ] Search → `q=` param
- [ ] Product detail → `fetchPosProduct(id)`
- [ ] Size / color picker → `product.variants` (stock 0 disable)
- [ ] Price → `product.price` (online/POS fallback already server pe)
- [ ] Out of stock badge → `!product.inStock` ya variant `stock === 0`
- [ ] Images → `product.images[0]` (+ gallery)
- [ ] Empty state → POS pe product ka **Show on website** off ho to list empty dikhegi — expected

---

## 7. POS side (shop owner) — website pe product dikhne ke liye

1. POS → **Create / Edit product**
2. **Website listing** section:
   - **Show on website** ON
   - Optional **Online sale price**
   - **Image URLs** add (https://...)
3. **Settings → Shop ID** copy → website `.env` mein `NEXT_PUBLIC_POS_SHOP_ID`

Bina `showOnWebsite` ke product public API mein **nahi** aayega.

---

## 8. Quick test (browser / curl)

```bash
curl "https://YOUR-POS-DOMAIN/api/public/products?shopId=YOUR_SHOP_ID"
curl "https://YOUR-POS-DOMAIN/api/public/categories?shopId=YOUR_SHOP_ID"
curl "https://YOUR-POS-DOMAIN/api/public/products?shopId=YOUR_SHOP_ID&id=PRODUCT_ID"
```

Expect: JSON with `products` / `categories`.  
CORS error: POS pe `PUBLIC_WEBSITE_ORIGINS` set karo website origin ke sath.

---

## 9. Out of scope (abhi mat banao)

- Website se order create → POS sale (future API)
- Customer credit / payments from website
- Image upload website → POS (abhi URL paste POS pe)
- Admin write from website into MongoDB

Pehle catalog live karo; orders baad mein.

---

## 10. Handoff notes for developer

1. Is file ko Dressify / website repo root mein copy karo (`WEBSITE_INTEGRATION.md`).
2. Env add karo (`POS_API_URL` + `SHOP_ID`).
3. `pos-api.js` add → product pages Firebase se hatao.
4. Firebase catalog code delete; unused packages uninstall (`npm uninstall firebase` agar aur kuch na bache).
5. Staging pe 1 product POS se online mark karke verify.

Questions / API change: POS repo maintainers se coordinate karo — public contract is `/api/public/*` only.
