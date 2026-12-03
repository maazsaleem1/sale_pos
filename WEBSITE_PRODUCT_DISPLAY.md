# Website Product Display (POS → Multikart)

Yeh guide **Dressify / Multikart website** ke liye hai.

**Zaroori rule:** Website pe **kabhi piece / stock number mat dikhao** (na “5 left”, na qty).  
Sizes sirf **available vs not available** dikhao — data admin ne POS pe click karke set kiya hota hai.

**API:** `https://sale-pos-eta.vercel.app` (local: `http://localhost:3001`)  
```http
GET /api/public/product-types?shopId={SHOP_ID}
GET /api/public/products?shopId={SHOP_ID}
GET /api/public/products?shopId={SHOP_ID}&productType=Tshirt
GET /api/public/products?shopId={SHOP_ID}&id={PRODUCT_ID}
```

---

## 1) Admin (POS) kya karta hai

Product create/edit:

1. **Product type** select — T-Shirt / Shirt / Pants / Trouser / Jeans / …  
2. **Show on website** ON  
3. **Website sizes** — type ke hisaab se **dynamic**:  
   - T-Shirt / Shirt / Hoodie / Trouser → **S M L XL XXL XXXL**  
   - Pants / Jeans → **28 30 32 34 36 38 40 42 44**  
   - Clicked = available; not clicked = cross on website  
4. **Website colours** — name + swatch + colour photo (click → that image)  
5. Description, gallery, optional online sale price  

---

## 1b) Website: product type filter (incl. custom Other)

POS pe **Other** select → admin type name likhta hai (e.g. `Kurta`).  
Wohi naam website pe filter chip banta hai.

```http
GET /api/public/product-types?shopId={SHOP_ID}
```

```json
{
  "productTypes": [
    {
      "id": "Tshirt",
      "value": "Tshirt",
      "name": "T-Shirt",
      "label": "T-Shirt",
      "isCustom": false,
      "productCount": 12
    },
    {
      "id": "Kurta",
      "value": "Kurta",
      "name": "Kurta",
      "label": "Kurta",
      "isCustom": true,
      "productCount": 3
    }
  ]
}
```

```jsx
// Type chips — presets + custom Other names
{types.map((t) => (
  <button
    key={t.value}
    onClick={() => loadProducts({ productType: t.value })}
  >
    {t.label} ({t.productCount})
  </button>
))}

// Filter — use exact value from chip (Tshirt or Kurta)
fetch(`${POS}/api/public/products?shopId=${SHOP}&productType=${encodeURIComponent(selectedType)}`)
```

Har product:
- `productType`: `"Tshirt"` ya custom `"Kurta"`
- `productTypeLabel`: display label (same for custom)
- `isCustom` on type list: `true` jab Other se likha ho

**Important:** filter query mein hamesha `productTypes[].value` use karo (`label` nahi).

---

## 2) API fields (website UI)

| UI | Field | Rule |
|----|--------|------|
| Name | `name` | Always |
| Description | `description` | Empty → hide |
| Images | `images[]`, `imageUrl` | Max 4; no qty |
| **Sale** badge | `onSale`, `saleLabel` | `onSale` → show **"Sale"** |
| Price before | `priceBefore` | Strike ~~before~~ |
| Price after | `priceAfter` / `price` | Current price |
| Sizes | `sizeOptions[]` | See below — **no `stock` field** |
| **COLOR** swatches | `colorOptions[]` | Click swatch → set main image to `color.imageUrl` |

### `sizeOptions` (use this)

```json
"sizeOptions": [
  { "size": "S", "available": false, "disabled": true },
  { "size": "M", "available": true, "disabled": false },
  { "size": "L", "available": true, "disabled": false },
  { "size": "XL", "available": false, "disabled": true },
  { "size": "XXL", "available": false, "disabled": true }
]
```

- `available: true` → customer click kare, select ho  
- `disabled: true` → cross / off, select na ho  
- **`stock` / piece count API mein nahi aata — mat dikhana**

Also: `websiteSizes: ["M","L"]` (sirf selected sizes).

### `colorOptions` (Multikart COLOR row)

```json
"colorOptions": [
  {
    "name": "White",
    "hex": "#ffffff",
    "imageUrl": "https://res.cloudinary.com/.../white-shirt.jpg",
    "available": true,
    "disabled": false
  },
  {
    "name": "Orange",
    "hex": "#ff7a00",
    "imageUrl": "https://res.cloudinary.com/.../orange-shirt.jpg",
    "available": true,
    "disabled": false
  }
]
```

**Behaviour:** user White swatch pe click kare → main product image = White wali `imageUrl`.  
Piece count mat dikhana.

---

## 3) Size UI example

```jsx
{product.sizeOptions?.length > 0 && (
  <div className="size-list">
    {product.sizeOptions.map((opt) => (
      <button
        key={opt.size}
        type="button"
        disabled={opt.disabled}
        className={
          opt.disabled
            ? "size-btn size-btn--unavailable"
            : selectedSize === opt.size
              ? "size-btn size-btn--selected"
              : "size-btn"
        }
        onClick={() => {
          if (!opt.disabled) setSelectedSize(opt.size);
        }}
      >
        {opt.size}
        {opt.disabled ? <span aria-hidden>✕</span> : null}
      </button>
    ))}
  </div>
)}
```

```css
.size-btn--unavailable {
  opacity: 0.45;
  text-decoration: line-through;
  cursor: not-allowed;
}
```

**Do not** render `opt.stock`, `stockTotal`, or “X pieces left”.

---

## 3b) Colour swatch → image swap

```jsx
const [activeImage, setActiveImage] = useState(
  product.imageUrl || product.images?.[0] || ""
);
const [selectedColor, setSelectedColor] = useState(
  product.colorOptions?.[0]?.name || null
);

// COLOR row (like Multikart)
{product.colorOptions?.length > 0 && (
  <div className="color-row">
    <span className="label">COLOR</span>
    {product.colorOptions.map((c) => (
      <button
        key={c.name}
        type="button"
        title={c.name}
        className={
          selectedColor === c.name ? "swatch swatch--selected" : "swatch"
        }
        style={{ backgroundColor: c.hex }}
        onClick={() => {
          setSelectedColor(c.name);
          setActiveImage(c.imageUrl); // ← White click → white shirt image
        }}
      />
    ))}
  </div>
)}

<img src={activeImage} alt={product.name} />
```

```css
.swatch {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid #ddd;
}
.swatch--selected {
  outline: 2px solid #999;
  outline-offset: 2px;
}
```

---

## 4) Sale price UI

```jsx
<div className="product-price">
  {product.onSale && <span className="badge-sale">{product.saleLabel || "Sale"}</span>}
  {product.priceBefore != null && (
    <span className="price-before">Rs. {product.priceBefore.toLocaleString()}</span>
  )}
  <span className="price-after">
    Rs. {(product.priceAfter ?? product.price).toLocaleString()}
  </span>
</div>
```

Sale jab POS pe **online sale price** listed price se **kam** ho.

---

## 5) Description + images

```jsx
{product.description ? <p>{product.description}</p> : null}
<img src={product.imageUrl || product.images?.[0]} alt={product.name} />
{product.images?.slice(0, 4).map((src) => (
  <img key={src} src={src} alt="" />
))}
```

---

## 6) Mapper hint

```js
export function mapPosProductToUi(p) {
  return {
    id: p.id,
    title: p.name,
    description: p.description || "",
    images: p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : [],
    image: p.imageUrl || p.images?.[0] || "",
    price: p.priceAfter ?? p.price,
    priceBefore: p.priceBefore,
    priceAfter: p.priceAfter ?? p.price,
    onSale: !!p.onSale,
    saleLabel: p.saleLabel || (p.onSale ? "Sale" : null),
    sizeOptions: p.sizeOptions || [],
    websiteSizes: p.websiteSizes || [],
    colorOptions: p.colorOptions || [], // { name, hex, imageUrl }
    colors: p.colors || [],
    variants: (p.variants || []).map((v) => ({
      id: v.id,
      color: v.color,
      size: v.size,
      available: v.available !== false,
    })),
  };
}
```

---

## 7) Website checklist

- [ ] **No piece / stock numbers** anywhere on product UI  
- [ ] Sizes from `sizeOptions` — disabled = cross  
- [ ] **COLOR** from `colorOptions` — click → `imageUrl` as main image  
- [ ] Sale badge + before/after prices  
- [ ] Description + gallery images  
- [ ] Cart only if selected size `available: true` (jab sizes hon)  

---

## Goal

Admin click → “yeh sizes website pe hain” → website pe wahi selectable; baaki crossed.  
Stock count customer ko nahi dikhta.
