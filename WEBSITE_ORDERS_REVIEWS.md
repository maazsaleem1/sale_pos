# Website Orders + Reviews → POS Admin

Dressify website → MongoDB POS. Firebase orders/reviews hatao; yeh APIs use karo.

**POS base:** `https://sale-pos-eta.vercel.app` (local: `http://localhost:3001`)  
**Shop ID:** Settings → Shop ID

---

## Orders

### Create (website checkout)

```http
POST /api/public/orders
Content-Type: application/json
```

```json
{
  "shopId": "YOUR_SHOP_ID",
  "customer": {
    "name": "Ali Khan",
    "email": "ali@email.com",
    "phone": "03001234567"
  },
  "shippingAddress": "Street 1, Lahore",
  "paymentMethod": "COD",
  "items": [
    {
      "productId": "...",
      "productName": "Winter Hoodie",
      "size": "L",
      "color": "White",
      "quantity": 2,
      "unitPrice": 4500,
      "imageUrl": "https://res.cloudinary.com/..."
    }
  ],
  "subtotal": 9000,
  "shipping": 249,
  "tax": 0,
  "totalAmount": 9249,
  "sendEmail": true
}
```

Server sets: `orderNumber` (`ORD-…`), `status: "Pending"`.  
Email: agar POS pe `EMAILJS_*` set ho to customer ko designed confirmation HTML jati hai.  
**Owner alert:** same time owner ko bhi “New order” email (set `OWNER_NOTIFY_EMAIL` — details `EMAIL_ORDER_TEMPLATE.md`).  

(`EMAIL_ORDER_TEMPLATE.md`). Admin pe **Email sent** dikhta hai; dubara bhejne ke liye **Resend**.

### Status flow (admin)

`Pending → Accepted → Shipped → Delivered` (ya `Cancelled`)

**Accept** pe POS matching variant stock cut hota hai (`productId` + `size` / `color`).

Admin UI: POS → **Online orders**

### Admin APIs (auth)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/online-orders` | List (`?status=&q=`) |
| GET | `/api/online-orders?id=` | Detail |
| PATCH | `/api/online-orders` | `{ id, status }` |
| PATCH | `/api/online-orders` | `{ action: "resendEmail", id }` |

---

## Reviews

### Submit (website)

```http
POST /api/public/reviews
```

```json
{
  "shopId": "YOUR_SHOP_ID",
  "productId": "...",
  "customerName": "Sara",
  "customerEmail": "sara@email.com",
  "rating": 5,
  "reviewTitle": "Great",
  "reviewText": "Fit was perfect"
}
```

Created as `status: "pending"`.

### Public list (product page)

```http
GET /api/public/reviews?shopId=...&productId=...
```

Sirf **`approved`** reviews.

### Admin

POS → **Reviews** — approve / reject / delete.

| Method | Path |
|--------|------|
| GET | `/api/reviews?status=pending` |
| PATCH | `/api/reviews` `{ id, status }` |
| DELETE | `/api/reviews?id=` |

---

## Website checklist

- [ ] Checkout → `POST /api/public/orders` with `customer.email` required  
- [ ] PDP reviews form → `POST /api/public/reviews`  
- [ ] PDP show → `GET /api/public/reviews?productId=` (approved only)  
- [ ] CORS: POS `PUBLIC_WEBSITE_ORIGINS` includes website domain  
- [ ] Remove Firebase `orders` / `reviews` writes  

---

## Goal

Website order/review → Mongo POS admin confirm/moderate → website pe status + approved reviews.
