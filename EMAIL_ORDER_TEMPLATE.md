# Order emails (website ↔ POS) — Resend (recommended)

**Problem:** Free Gmail + EmailJS → customer mails **spam** mein jati hain.  
**Fix:** **Resend** + apna domain (`dressifyclothing.com`) — SPF/DKIM → Inbox.

**Kaun bhejta hai?** POS server.  
**Website:** sirf `POST /api/public/orders` — browser EmailJS **nahi**.

---

## Aap ab yeh karo (checklist)

### 1) Resend account

1. [resend.com](https://resend.com) → Sign up
2. **Domains** → Add `dressifyclothing.com`
3. Jo DNS records Resend dikhaye (SPF, DKIM, optionally DMARC) apne domain DNS pe add karo
4. Status **Verified** hone ka wait
5. **API Keys** → Create → copy key (`re_…`)

### 2) From address

Domain verify ke baad From use karo, e.g.:

`Dressify <orders@dressifyclothing.com>`

(Verify se pehle testing ke liye Resend temporary `onboarding@resend.dev` allow karta hai — sirf apne signup email pe send; production ke liye domain zaroori.)

### 3) Vercel (POS project) env

```env
RESEND_API_KEY=re_xxxxxxxx
EMAIL_FROM=Dressify <orders@dressifyclothing.com>
EMAIL_REPLY_TO=dressifysupport@gmail.com
OWNER_NOTIFY_EMAIL=dressifysupport@gmail.com
NEXT_PUBLIC_SUPPORT_EMAIL=dressifysupport@gmail.com
NEXT_PUBLIC_WEBSITE_URL=https://dressifyclothing.com
NEXT_PUBLIC_BRAND_NAME=Dressify
NEXT_PUBLIC_BRAND_TAGLINE=Men's Clothing
NEXT_PUBLIC_APP_URL=https://sale-pos-eta.vercel.app
```

**Redeploy** POS.

Agar `RESEND_API_KEY` set hai → POS **Resend** use karega (EmailJS ignore).  
Agar Resend nahi → purana EmailJS fallback (spam risk).

### 4) Test

1. Website se order — form pe apna Gmail
2. Inbox check (spam rarely with verified domain)
3. Owner pe “New website order”
4. POS → Online orders → Email sent badge

---

## Flow

```
Website checkout
  → POST {POS_API}/api/public/orders  { customer.email, sendEmail: true }
  → POS createOnlineOrder
       ├─ Resend → customer.email   (Order Confirmed)
       └─ Resend → OWNER_NOTIFY_EMAIL (New website order)
```

| Mail     | To                   | From                  |
| -------- | -------------------- | --------------------- |
| Customer | Form email           | `EMAIL_FROM` (domain) |
| Owner    | `OWNER_NOTIFY_EMAIL` | same                  |

---

## Website env (no email keys)

```env
NEXT_PUBLIC_POS_API_URL=https://sale-pos-eta.vercel.app
NEXT_PUBLIC_POS_SHOP_ID=YOUR_SHOP_ID
```

```json
{
  "shopId": "YOUR_SHOP_ID",
  "customer": { "name": "…", "email": "customer@gmail.com", "phone": "…" },
  "shippingAddress": "…",
  "paymentMethod": "COD",
  "items": […],
  "sendEmail": true
}
```

---

## Why not EmailJS + Gmail?

|       | EmailJS + Gmail      | Resend + domain         |
| ----- | -------------------- | ----------------------- |
| Inbox | Aksar spam           | SPF/DKIM → reliable     |
| From  | Personal Gmail       | `orders@yourdomain.com` |
| Scale | Weak for shop orders | Built for transactional |

EmailJS env (`EMAILJS_*`) optional fallback — Resend prefer karo.

---

## Admin (POS)

| State      | UI                           |
| ---------- | ---------------------------- |
| Never sent | Not sent · Send confirmation |
| Sent       | Email sent · Resend          |

---

## Related

- Orders API: [`WEBSITE_ORDERS_REVIEWS.md`](./WEBSITE_ORDERS_REVIEWS.md)
