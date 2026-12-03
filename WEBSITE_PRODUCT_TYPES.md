# Website — Product Type Filter (README)

POS se products **type** ke sath aate hain. Website pe chips banao taake user **T-Shirts** / **Pants** / custom **Kurta** pe click karke list filter kare.

---

## Endpoints

```http
GET {POS_API}/api/public/product-types?shopId={SHOP_ID}
GET {POS_API}/api/public/products?shopId={SHOP_ID}&productType={TYPE_VALUE}
```

Local example:

```env
NEXT_PUBLIC_POS_API_URL=http://localhost:3001
NEXT_PUBLIC_POS_SHOP_ID=6a54e5cc233ddea89b76662c
```

---

## POS admin behaviour

1. Create/Edit product → **Product type** dropdown  
2. Presets: T-Shirt, Shirt, Pants, Trouser, …  
3. **Other (write your own)** → text box → e.g. `Kurta`, `Export mix`  
4. Custom name **exactly** website chip ban jati hai  

Sizes:

| Type | Size buttons |
|------|----------------|
| T-Shirt, Shirt, Hoodie, Jacket, Trouser, custom Other | S M L XL XXL XXXL |
| Pants, Jeans, Shorts | 28–44 |

---

## Website implementation

### 1) Load type chips

```js
const res = await fetch(
  `${process.env.NEXT_PUBLIC_POS_API_URL}/api/public/product-types?shopId=${process.env.NEXT_PUBLIC_POS_SHOP_ID}`
);
const { productTypes } = await res.json();
// [{ value: "Tshirt", label: "T-Shirt", isCustom: false, productCount: 12 },
//  { value: "Kurta", label: "Kurta", isCustom: true, productCount: 3 }]
```

### 2) Render chips

```jsx
<button type="button" onClick={() => setType(null)}>All</button>
{productTypes.map((t) => (
  <button
    key={t.value}
    type="button"
    className={selected === t.value ? "active" : ""}
    onClick={() => setType(t.value)}
  >
    {t.label}
  </button>
))}
```

### 3) Load products for selected type

```js
const url = new URL(`${POS}/api/public/products`);
url.searchParams.set("shopId", SHOP_ID);
if (selectedType) url.searchParams.set("productType", selectedType);
const { products } = await fetch(url).then((r) => r.json());
```

### 4) Show type on product card / PDP

```jsx
<span className="badge">{product.productTypeLabel || product.productType}</span>
```

---

## Checklist

- [ ] Call `/api/public/product-types` for shop nav / filter row  
- [ ] Click chip → `productType=` query (use `value`, not only label)  
- [ ] Custom Other types (`isCustom: true`) same UI as presets  
- [ ] Product card shows `productTypeLabel`  
- [ ] “All” clears `productType` filter  

---

## Goal

User website pe **Tshirts** click kare → sirf Tshirts.  
**Kurta** (Other se likha) click kare → sirf Kurta products.
