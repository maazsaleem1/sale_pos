# Website Size Guide (measurement chart)

Yeh guide **website team** ke liye hai — POS pe bana size chart product detail (PDP) pe kaise dikhana hai.

**POS API:** `https://sale-pos-eta.vercel.app` (local: `http://localhost:3001`)  
**Shop ID:** Settings → Shop ID

```env
NEXT_PUBLIC_POS_API_URL=https://sale-pos-eta.vercel.app
NEXT_PUBLIC_POS_SHOP_ID=YOUR_SHOP_ID
```

---

## 1) Big picture

```
POS Admin                              Website PDP
─────────                              ──────────
Size charts (templates)     ──API──►   product.sizeGuide
Product → attach chart                 Accordion / table
Show size guide ON                     null → section hide
```

| Field | Kaam |
|-------|------|
| `sizeOptions` | Size **buttons** (S/M/L ya 28–44) — cart ke liye |
| `sizeGuide` | Measurement **table** (Chest/Waist/…) — Size chart accordion |

Dono alag hain. Buttons ke bina bhi guide ho sakti hai, aur reverse bhi.

---

## 2) POS setup (pehle yeh)

1. POS → **Size charts** (`/size-charts`)
2. **Product type** select → template auto:
   - **Trouser / Pants / Jeans / Shorts** → `Size, Waist, Length, Thigh, Bottom`
   - **T-Shirt / Shirt / Hoodie / Jacket** → `Size, Chest, Shoulder, Length, Sleeve`
3. Numbers edit / rows-columns add-remove → **Save**
4. Product create/edit → website ON → **Size guide** chart select → **Show size guide on website** ON

Jab tak product pe chart attach + show ON nahi, API `sizeGuide: null` bhejti hai.

---

## 3) API

### Product detail (primary)

```http
GET {POS_API}/api/public/products?shopId={SHOP_ID}&id={PRODUCT_ID}
```

### Product list (same field)

```http
GET {POS_API}/api/public/products?shopId={SHOP_ID}
```

Har product object mein `sizeGuide` already include hota hai (extra call nahi).

### Response shape

```ts
type SizeGuide = {
  id: string;
  name: string;                 // e.g. "Men's Baggy Trouser"
  categoryLabel: string | null; // e.g. "Trouser" | "Tshirt"
  unit: "inches" | "cm";
  columns: string[];            // first column always "Size"
  rows: Record<string, string>[];
};

type Product = {
  id: string;
  name: string;
  // ...
  sizeOptions: { size: string; available: boolean; disabled: boolean }[];
  sizeGuide: SizeGuide | null;  // null → hide UI
};
```

### Example (bottoms)

```json
{
  "product": {
    "id": "...",
    "name": "Baggy Trouser",
    "sizeGuide": {
      "id": "...",
      "name": "Men's Baggy Trouser",
      "categoryLabel": "Trouser",
      "unit": "inches",
      "columns": ["Size", "Waist", "Length", "Thigh", "Bottom"],
      "rows": [
        {
          "Size": "S",
          "Waist": "28–30",
          "Length": "39",
          "Thigh": "12",
          "Bottom": "9"
        },
        {
          "Size": "M",
          "Waist": "30–32",
          "Length": "40",
          "Thigh": "13",
          "Bottom": "9.5"
        }
      ]
    }
  }
}
```

### Example (tops)

```json
{
  "sizeGuide": {
    "name": "Drop Shoulder Tee",
    "categoryLabel": "Tshirt",
    "unit": "inches",
    "columns": ["Size", "Chest", "Shoulder", "Length", "Sleeve"],
    "rows": [
      {
        "Size": "S",
        "Chest": "38–40",
        "Shoulder": "16",
        "Length": "27",
        "Sleeve": "8"
      }
    ]
  }
}
```

### Kab `null` aata hai

- Product pe koi chart attach nahi  
- **Show size guide** OFF  
- Chart delete / inactive  

→ Accordion / section **mat dikhao**.

---

## 4) Website PDP UI

### Placement

Size buttons ke **neeche** (ya Description ke paas) — Multikart-style “Size chart” link / accordion.

### Rules

- `if (!product.sizeGuide) return null`
- Columns / rows **dynamic** — hardcode `Waist` / `Chest` mat karo  
- `unit` soft label: `inches` ya `cm`  
- Table mobile pe horizontal scroll OK  

### React component (copy-paste)

```tsx
type SizeGuide = {
  id: string;
  name: string;
  categoryLabel: string | null;
  unit: "inches" | "cm";
  columns: string[];
  rows: Record<string, string>[];
};

export function ProductSizeGuide({ sizeGuide }: { sizeGuide: SizeGuide | null }) {
  if (!sizeGuide?.columns?.length || !sizeGuide?.rows?.length) return null;

  return (
    <details className="product-size-guide">
      <summary>Size chart</summary>
      <p className="size-guide-meta">
        {sizeGuide.name}
        {sizeGuide.unit ? ` · ${sizeGuide.unit}` : ""}
      </p>
      <div className="size-guide-scroll">
        <table>
          <thead>
            <tr>
              {sizeGuide.columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sizeGuide.rows.map((row, i) => (
              <tr key={i}>
                {sizeGuide.columns.map((col) => (
                  <td key={col}>{row[col] ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
```

### Usage on PDP

```tsx
// after fetching product detail
<ProductSizeGuide sizeGuide={product.sizeGuide} />
```

### Minimal CSS

```css
.product-size-guide summary {
  cursor: pointer;
  font-weight: 600;
}
.size-guide-meta {
  font-size: 0.875rem;
  opacity: 0.7;
  margin: 0.5rem 0;
}
.size-guide-scroll {
  overflow-x: auto;
}
.size-guide-scroll table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
.size-guide-scroll th,
.size-guide-scroll td {
  border: 1px solid #e5e5e5;
  padding: 0.5rem 0.75rem;
  text-align: left;
  white-space: nowrap;
}
.size-guide-scroll th {
  background: #f5f5f5;
  font-weight: 600;
}
```

---

## 5) Fetch helper (website)

```ts
const POS = process.env.NEXT_PUBLIC_POS_API_URL!;
const SHOP = process.env.NEXT_PUBLIC_POS_SHOP_ID!;

export async function getProduct(productId: string) {
  const res = await fetch(
    `${POS}/api/public/products?shopId=${SHOP}&id=${productId}`,
    { next: { revalidate: 60 } } // or your cache strategy
  );
  if (!res.ok) throw new Error("Product fetch failed");
  const data = await res.json();
  return data.product; // includes sizeGuide
}
```

CORS public APIs pe already enabled hai — browser se direct call OK.

---

## 6) Do NOT

- `sizeGuide` columns hardcode (`Waist` only) — tops pe break hoga  
- Size buttons (`sizeOptions`) ko measurement table samajhna  
- Extra POS admin API call — public product response kaafi hai  
- `sizeGuide: null` pe empty table dikhana  

---

## 7) QA checklist

- [ ] POS pe Trouser chart save + product attach + show ON  
- [ ] PDP: bottoms columns dikhein  
- [ ] T-Shirt chart attach → Chest / Shoulder / Sleeve dikhein  
- [ ] Show OFF → accordion gayab  
- [ ] Chart detach → `sizeGuide: null`  
- [ ] Mobile: table scroll / readable  
- [ ] `sizeOptions` buttons pehle jaisi rahein (cart flow)  

---

## Related

- Menu / drawer: [`WEBSITE_MENU.md`](./WEBSITE_MENU.md)  
- Full design brief: [`WEBSITE_DESIGN_BRIEF.md`](./WEBSITE_DESIGN_BRIEF.md)  
