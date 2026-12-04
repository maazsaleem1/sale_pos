# Website Images (POS Admin → Dressify)

Yeh guide batati hai ke **admin panel se product images kaise add hoti hain** aur website unhe API se kaise use kare.

**POS API:** `https://sale-pos-eta.vercel.app` (local: `http://localhost:3001`)  
**Shop ID:** Settings → Shop ID

```env
NEXT_PUBLIC_POS_API_URL=https://sale-pos-eta.vercel.app
NEXT_PUBLIC_POS_SHOP_ID=YOUR_SHOP_ID
```

---

## 1) Big picture

```
Admin (POS)                         Cloudinary                 Website
───────────                         ──────────                 ───────
Upload file / paste URL  ──►  secure HTTPS URL  ──stored──►  MongoDB
Product Save                          │                        images[]
                                      └──────────────────────► Public API
                                                               images / imageUrl
                                                               colorOptions[].imageUrl
```

- Images **server pe file store nahi** hoti — sirf **HTTPS URLs** MongoDB mein save hoti hain.
- Upload **Cloudinary** unsigned preset se hota hai (browser → Cloudinary).
- Website sirf public product API se URLs leti hai — alag upload API nahi.

---

## 2) Admin panel — do image types

Product **Create / Edit** (`/products/create`, `/products/[id]/edit`):

### A) Product gallery (`images[]`) — max **4**

Field: **Product images**

| Action | Kya hota hai |
|--------|----------------|
| **Upload image** | File → Cloudinary → `secure_url` list mein add |
| **Add image** (URL paste) | Koi bhi HTTPS image URL paste |
| Remove | List se URL hatao |
| Order | **Pehli image = main / thumbnail** (`imageUrl`) |

Pehli image listing card + PDP default hero ke liye use hoti hai.

### B) Website colours (`websiteColors[]`) — max **8**

Sirf jab **Show on website** ON ho.

Har colour:

| Field | Example |
|-------|---------|
| `name` | `Navy` |
| `hex` | `#0d2137` (swatch) |
| `imageUrl` | Us colour ki product photo (Cloudinary / URL) |

Website pe COLOUR swatch click → main image us colour ki `imageUrl` se replace.

---

## 3) POS Cloudinary setup (admin upload ke liye)

POS env (Vercel / `.env.local`):

```env
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset
NEXT_PUBLIC_CLOUDINARY_FOLDER=retail-shop/products
```

- Preset **unsigned** hona chahiye (browser upload).
- Agar Cloudinary configure nahi → Upload button disable; **URL paste** phir bhi kaam karta hai.
- Max file size upload: **10MB**, type: `image/*`.

---

## 4) Admin checklist (naya product)

1. Product create/edit kholo  
2. **Show on website** ON  
3. **Product images** → Upload (ya URL) — pehli = main  
4. Optional: **Website colours** → name + colour photo upload  
5. Save  

List / PDP pe images tabhi aati hain jab product `showOnWebsite: true` + `isActive` ho.

---

## 5) Public API (website)

```http
GET {POS_API}/api/public/products?shopId={SHOP_ID}
GET {POS_API}/api/public/products?shopId={SHOP_ID}&id={PRODUCT_ID}
```

### Image-related fields

```ts
type PublicProduct = {
  id: string;
  name: string;

  /** Gallery — max 4 HTTPS URLs (order = admin order) */
  images: string[];

  /** Same as images[0] — listing thumbnail / Multikart imageUrl */
  imageUrl: string | null;

  /** COLOR row: click → set hero to color.imageUrl */
  colorOptions: {
    name: string;
    hex: string;
    imageUrl: string;
    available: boolean;
    disabled: boolean;
  }[];

  /** Same data as colorOptions (legacy alias) */
  websiteColors: {
    name: string;
    hex: string;
    imageUrl: string;
    available: boolean;
    disabled: boolean;
  }[];
};
```

### Example

```json
{
  "product": {
    "id": "...",
    "name": "Drop Shoulder Tee",
    "imageUrl": "https://res.cloudinary.com/.../main.jpg",
    "images": [
      "https://res.cloudinary.com/.../main.jpg",
      "https://res.cloudinary.com/.../side.jpg",
      "https://res.cloudinary.com/.../back.jpg"
    ],
    "colorOptions": [
      {
        "name": "Black",
        "hex": "#111111",
        "imageUrl": "https://res.cloudinary.com/.../black.jpg",
        "available": true,
        "disabled": false
      },
      {
        "name": "Navy",
        "hex": "#0d2137",
        "imageUrl": "https://res.cloudinary.com/.../navy.jpg",
        "available": true,
        "disabled": false
      }
    ]
  }
}
```

Empty gallery → `images: []`, `imageUrl: null` → website pe placeholder use karo.

---

## 6) Website integration

### Listing card

```tsx
<img
  src={product.imageUrl || product.images?.[0] || "/placeholder-product.png"}
  alt={product.name}
/>
```

### PDP gallery

```tsx
const gallery =
  product.images?.length > 0
    ? product.images
    : ["/placeholder-product.png"];

// main image state
const [activeSrc, setActiveSrc] = useState(gallery[0]);

// thumbs
{gallery.map((src) => (
  <button key={src} type="button" onClick={() => setActiveSrc(src)}>
    <img src={src} alt="" />
  </button>
))}
```

### Colour swatch → change main image

```tsx
{product.colorOptions?.map((c) => (
  <button
    key={c.name}
    type="button"
    title={c.name}
    style={{ backgroundColor: c.hex }}
    onClick={() => setActiveSrc(c.imageUrl)}
  />
))}
```

### Rules

- URLs already **HTTPS CDN** (Cloudinary / pasted) — next/image ke liye Cloudinary domain allowlist mein add karo  
- Max **4** gallery images expect karo  
- Colour images gallery se alag ho sakti hain — dono merge mat karo unless design chaahe  
- Stock / qty images pe mat likho  

### `next.config` (agar `next/image` use ho)

```js
// next.config.js
images: {
  remotePatterns: [
    { protocol: "https", hostname: "res.cloudinary.com" },
    // agar purani Firebase / other CDN URLs hon:
    // { protocol: "https", hostname: "firebasestorage.googleapis.com" },
  ],
},
```

---

## 7) Flow diagram (admin → site)

```
1. Admin: Upload "front.jpg"
2. Browser → Cloudinary unsigned upload
3. Cloudinary returns https://res.cloudinary.com/.../front.jpg
4. POS saves product.images = [frontUrl, ...]
5. Website GET /api/public/products?...
6. Response.images / imageUrl / colorOptions
7. <img src={...}> / next/image
```

Website **kabhi** Cloudinary preset / upload nahi karti — sirf display.

---

## 8) FAQ

**Q: Image kahan store hoti hai?**  
Cloudinary (upload) ya jo URL paste ki; MongoDB mein sirf string URL.

**Q: Firebase Storage purani URLs?**  
Haan — Product images → URL paste → Save. Public API wahi URL return karegi.

**Q: Gallery vs colour photo?**  
Gallery = general PDP carousel. Colour photo = us colour pe click pe hero change.

**Q: Upload button grey kyun?**  
POS pe Cloudinary env missing — URL paste use karo ya env set karo.

---

## 9) QA checklist

- [ ] POS Cloudinary env set (upload test)  
- [ ] Product: 2–4 gallery images + Show on website ON  
- [ ] List API: `imageUrl` = pehli image  
- [ ] PDP: gallery thumbs + main  
- [ ] Colour swatch click → colour `imageUrl`  
- [ ] No images → placeholder, no broken `<img>`  
- [ ] `next/image` domains allowlisted  

---

## Related

- Full product UI: [`WEBSITE_PRODUCT_DISPLAY.md`](./WEBSITE_PRODUCT_DISPLAY.md)  
- General integration: [`WEBSITE_INTEGRATION.md`](./WEBSITE_INTEGRATION.md)  
- Size measurement guide: [`WEBSITE_SIZE_GUIDE.md`](./WEBSITE_SIZE_GUIDE.md)  
