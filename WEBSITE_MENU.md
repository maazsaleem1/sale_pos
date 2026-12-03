# Website Menu + Side Drawer (POS → Dressify)

Yeh guide **website team** ke liye hai — nested menu (New Arrival / Mens → Tshirt → …) kaise **side drawer** mein dikhana hai aur products filter karne hain.

**POS API:** `https://sale-pos-eta.vercel.app` (local: `http://localhost:3001`)  
**Shop ID:** Settings → Shop ID  

```env
NEXT_PUBLIC_POS_API_URL=https://sale-pos-eta.vercel.app
NEXT_PUBLIC_POS_SHOP_ID=YOUR_SHOP_ID
```

---

## 1) Big picture

```
POS Admin                          Website
─────────                          ───────
Website menu tree     ──API──►     Side drawer accordion
Product → leaf category            Click leaf / parent → shop filter
New Arrival toggle                 New Arrival → isNewArrival products
```

Customer hamburger / menu icon → **side drawer** khule → tree expand kare → category click → `/shop?categorySlug=dropshoulder` (ya jo route tum use karte ho).

---

## 2) Design (side drawer)

### Layout

| Zone | Content |
|------|---------|
| Header | Logo / “MENU” + Close (X) |
| Body | Scrollable nested list |
| Footer (optional) | Contact / WhatsApp / Bag link |

### Visual rules

- Full-height panel from **left** (LTR) — mobile pe almost full width (`min(100vw - 48px, 360px)`)
- Backdrop dim (`rgba(0,0,0,0.4)`), click → close  
- Escape key → close  
- Body scroll lock jab drawer open ho  
- Open animation: slide-in 200–300ms  
- Typography: uppercase small labels for top level (NEW ARRIVAL, MENS); children normal case  

### Interaction

```
NEW ARRIVAL                    → tap = go to products (no children)
MENS                      [+]  → tap chevron = expand / collapse
  Tshirt                  [+]  → expand
    Dropshoulder               → tap = filter products + close drawer
    PlainTees
    Printed Tshirt
  Shirts                  [+]
    Casual shirts
    Formal shirts
  Pants                   [+]
    Cotton pants
    Denim jeans
  Trouser                 [+]
    Baggy Trouser
    Plain Trouser
```

- **Leaf** (no children) → navigate + close drawer  
- **Parent with children** → expand only (optional: long-press / “View all” = filter by parent slug)  
- Show `productCount` softly: `Dropshoulder (2)` — optional  

### Wireframe (ASCII)

```
┌─────────────────────────────┐
│  MENU                    ✕  │
├─────────────────────────────┤
│  NEW ARRIVAL                │
│  MENS                     − │
│    Tshirt                 − │
│      Dropshoulder           │
│      PlainTees              │
│      Printed Tshirt         │
│    Shirts                 + │
│    Pants                  + │
│    Trouser                + │
├─────────────────────────────┤
│  Contact · Bag              │
└─────────────────────────────┘
         ░░░ backdrop ░░░
```

Desktop: same drawer from header menu icon, **or** top nav mega-menu — drawer mobile-first rakho; desktop pe optional hover mega-panel.

---

## 3) APIs

### Load menu tree (drawer data)

```http
GET {POS}/api/public/website-categories?shopId={SHOP_ID}
```

```json
{
  "shop": { "id": "...", "name": "Dressify Clothing" },
  "categories": [
    {
      "id": "...",
      "name": "New Arrival",
      "slug": "new-arrival",
      "special": "newArrival",
      "productCount": 3,
      "children": []
    },
    {
      "id": "...",
      "name": "Mens",
      "slug": "mens",
      "productCount": 12,
      "children": [
        {
          "name": "Tshirt",
          "slug": "tshirt",
          "sizeChart": "alpha",
          "productCount": 5,
          "children": [
            {
              "name": "Dropshoulder",
              "slug": "dropshoulder",
              "productCount": 2,
              "children": []
            }
          ]
        }
      ]
    }
  ]
}
```

**Rules**

| Field | Use |
|-------|-----|
| `slug` | Filter query + URLs — hamesha `slug`, `name` nahi |
| `special: "newArrival"` | Products: `newArrival=true` ya `categorySlug=new-arrival` |
| `children: []` | Leaf → navigate on click |
| `productCount` | Optional badge |

### Load products for a menu click

```http
# Leaf or parent (parent = all descendants)
GET {POS}/api/public/products?shopId={SHOP_ID}&categorySlug=dropshoulder
GET {POS}/api/public/products?shopId={SHOP_ID}&categorySlug=tshirt

# New Arrival
GET {POS}/api/public/products?shopId={SHOP_ID}&newArrival=true
GET {POS}/api/public/products?shopId={SHOP_ID}&categorySlug=new-arrival
```

Product pe extra fields:

- `websiteCategory`: `{ id, name, slug, pathLabel, sizeChart }`
- `isNewArrival`: boolean  

Legacy filter ab bhi kaam karta hai: `?productType=Tshirt`.

---

## 4) Website code sketch

### Fetch menu once (header / layout)

```js
// helpers/pos/menu.js
export async function fetchWebsiteMenu() {
  const base = process.env.NEXT_PUBLIC_POS_API_URL;
  const shopId = process.env.NEXT_PUBLIC_POS_SHOP_ID;
  const res = await fetch(
    `${base}/api/public/website-categories?shopId=${shopId}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Menu failed");
  return data.categories || [];
}
```

### Side drawer component (pattern)

```jsx
function MenuDrawer({ open, onClose, categories, onSelect }) {
  if (!open) return null;

  return (
    <div className="df-drawer-root" role="dialog" aria-modal="true">
      <button type="button" className="df-drawer-backdrop" onClick={onClose} aria-label="Close menu" />
      <aside className="df-drawer-panel">
        <header className="df-drawer-head">
          <span>Menu</span>
          <button type="button" onClick={onClose}>✕</button>
        </header>
        <nav className="df-drawer-nav">
          {(categories || []).map((node) => (
            <MenuNode
              key={node.id || node.slug}
              node={node}
              depth={0}
              onSelect={(n) => {
                onSelect(n);
                onClose();
              }}
            />
          ))}
        </nav>
      </aside>
    </div>
  );
}

function MenuNode({ node, depth, onSelect }) {
  const kids = node.children || [];
  const hasKids = kids.length > 0;
  const [open, setOpen] = useState(depth < 1); // top level open optional

  if (!hasKids) {
    return (
      <button
        type="button"
        className="df-menu-link"
        style={{ paddingLeft: 16 + depth * 14 }}
        onClick={() => onSelect(node)}
      >
        {node.name}
        {node.productCount > 0 ? (
          <span className="df-menu-count">{node.productCount}</span>
        ) : null}
      </button>
    );
  }

  return (
    <div>
      <div
        className="df-menu-row"
        style={{ paddingLeft: 16 + depth * 14 }}
      >
        <button type="button" className="df-menu-parent" onClick={() => setOpen((v) => !v)}>
          <span>{node.name}</span>
          <span aria-hidden>{open ? "−" : "+"}</span>
        </button>
        {/* Optional: view all under parent */}
        <button type="button" className="df-menu-all" onClick={() => onSelect(node)}>
          All
        </button>
      </div>
      {open
        ? kids.map((child) => (
            <MenuNode
              key={child.id || child.slug}
              node={child}
              depth={depth + 1}
              onSelect={onSelect}
            />
          ))
        : null}
    </div>
  );
}
```

### On select → shop page

```js
function handleMenuSelect(node) {
  if (node.special === "newArrival" || node.slug === "new-arrival") {
    router.push("/shop?newArrival=1");
    return;
  }
  router.push(`/shop?categorySlug=${encodeURIComponent(node.slug)}`);
}
```

### Shop page load products

```js
async function loadShopProducts({ categorySlug, newArrival }) {
  const url = new URL(`${POS}/api/public/products`);
  url.searchParams.set("shopId", SHOP_ID);
  if (newArrival) url.searchParams.set("newArrival", "true");
  else if (categorySlug) url.searchParams.set("categorySlug", categorySlug);
  const { products } = await fetch(url).then((r) => r.json());
  return products;
}
```

### Header trigger

```jsx
<button type="button" aria-label="Open menu" onClick={() => setDrawerOpen(true)}>
  ☰ {/* or Menu icon */}
</button>

<MenuDrawer
  open={drawerOpen}
  onClose={() => setDrawerOpen(false)}
  categories={menu}
  onSelect={handleMenuSelect}
/>
```

---

## 5) CSS hints (minimal)

```css
.df-drawer-root { position: fixed; inset: 0; z-index: 80; }
.df-drawer-backdrop {
  position: absolute; inset: 0; border: 0;
  background: rgba(0,0,0,0.4);
}
.df-drawer-panel {
  position: absolute; top: 0; left: 0; bottom: 0;
  width: min(360px, calc(100vw - 48px));
  background: #fff;
  display: flex; flex-direction: column;
  transform: translateX(0);
  box-shadow: 4px 0 24px rgba(0,0,0,0.12);
}
.df-drawer-nav { flex: 1; overflow-y: auto; padding: 8px 0 24px; }
.df-menu-link, .df-menu-parent {
  width: 100%; text-align: left; border: 0; background: transparent;
  padding: 12px 16px; font-size: 14px; cursor: pointer;
}
.df-menu-count { opacity: 0.5; margin-left: 8px; font-size: 12px; }
```

RTL: panel `right: 0; left: auto` + `translateX` mirror.

---

## 6) POS admin (reference)

1. POS → **Website menu** — tree seed / edit  
2. Product → Show on website → pick **Website menu category**  
3. Optional **New Arrival** switch  

Details for shop owners stay in POS UI; website only consumes public APIs.

---

## 7) Website checklist

- [ ] `fetchWebsiteMenu` on app load / layout  
- [ ] Header **☰** opens side drawer  
- [ ] Nested `+` / `−` expand  
- [ ] Leaf click → `categorySlug` shop filter + drawer close  
- [ ] New Arrival → `newArrival=true`  
- [ ] Parent “All” optional → parent `categorySlug` (subtree products)  
- [ ] Empty state: “No products in this category”  
- [ ] Backdrop + Esc + body scroll lock  
- [ ] Mobile + desktop both work  

---

## Goal

User kisi bhi page pe aaye → menu drawer khole → **Mens › Tshirt › Dropshoulder** select kare → sahi products dikhein — bilkul POS tree ke mutabiq.
