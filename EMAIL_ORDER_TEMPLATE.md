# Order confirmation email (EmailJS)

POS sends confirmation when:

1. Website creates an order (`POST /api/public/orders`, default `sendEmail: true`)
2. Admin clicks **Send / Resend confirmation email** on Online orders

## Env (POS `.env.local` + Vercel)

Use the **same** Dressify EmailJS app as the website:

```env
EMAILJS_SERVICE_ID=service_nzioc7a
EMAILJS_TEMPLATE_ID=template_e7ha0k3
EMAILJS_PUBLIC_KEY=hV25LzOUnqnnf2yMr
EMAILJS_PRIVATE_KEY=   # EmailJS → Account → API keys → Private Key (needed for POS server send)
NEXT_PUBLIC_WEBSITE_URL=https://dressifyclothing.com
NEXT_PUBLIC_SUPPORT_EMAIL=support@dressify.com
NEXT_PUBLIC_BRAND_NAME=Dressify
NEXT_PUBLIC_BRAND_TAGLINE=Men's Clothing
# Owner alert when website places a new order (recommended)
OWNER_NOTIFY_EMAIL=you@gmail.com
# Optional: POS link in owner email
NEXT_PUBLIC_APP_URL=https://sale-pos-eta.vercel.app
```

**Important:** Website browser send only needs the public key. POS calls EmailJS from the **server**, so set `EMAILJS_PRIVATE_KEY` or sends can fail/auth-error.

## Owner notification (new website order)

Customer ko confirmation email ke **saath**, POS owner ko bhi alert bhejta hai.

| Priority | Source                                  |
| -------- | --------------------------------------- |
| 1        | `OWNER_NOTIFY_EMAIL` env                |
| 2        | Shop owner user ka `email` (User model) |
| 3        | `NEXT_PUBLIC_SUPPORT_EMAIL`             |

EmailJS template ka **To** field `{{email}}` hona chahiye — owner mail mein yeh owner address set hota hai, `html_content` alag “New order received” layout hota hai.

Owner email mein: order #, total, customer name/phone/address, items, **Open in POS → Online orders** button.

Agar teeno sources empty → owner email skip (customer email phir bhi chal sakti hai).

Restart `npm run dev` after changing env. On Vercel, add the same vars → Redeploy.

## Template (`template_e7ha0k3`)

Already in EmailJS — paste from website  
`docs/email-templates/order-confirmation.html` if you need to restore it.

POS payload matches website keys:

| Key                                                  | Example                                             |
| ---------------------------------------------------- | --------------------------------------------------- |
| `email`                                              | customer Gmail (To)                                 |
| `order_id`                                           | `ORD-…`                                             |
| `order_date`                                         | `2 December 2026`                                   |
| `customer_name`                                      | Full name                                           |
| `status_message`                                     | Status text                                         |
| `orders[]`                                           | `image_url`, `name`, `units`, `size_label`, `price` |
| `cost_shipping` / `cost_tax` / `cost_total`          | `Rs. 249`                                           |
| `shipping_address`, `payment_method`, `website_link` | …                                                   |

Optional extra: `html_content` (full HTML). Existing template ignores it unless you change Content to `{{{html_content}}}`.

## Admin behaviour

| State      | UI                                                                    |
| ---------- | --------------------------------------------------------------------- |
| Never sent | Badge **Not sent** · **Send confirmation email**                      |
| Sent       | Badge **Email sent** (+ time, ×count) · **Resend confirmation email** |

Fields: `confirmationEmailSent`, `confirmationEmailSentAt`, `confirmationEmailCount`.
