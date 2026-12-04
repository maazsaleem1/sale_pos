const DEFAULT_SHIPPING_PKR = 249;

const STATUS_MESSAGES = {
  Pending: "We've received your order and will notify you when it ships.",
  Accepted: "We've accepted your order and will process it shortly.",
  Shipped:
    "Your order has been shipped! Tracking details are included below when available.",
  Delivered:
    "Thank you for your order. Your order has been delivered. Happy shopping!",
};

const STATUS_BADGE = {
  Pending: "Confirmed",
  Accepted: "Accepted",
  Shipped: "Shipped",
  Delivered: "Delivered",
  Cancelled: "Cancelled",
};

export function formatPricePkr(price) {
  const formatted = (Number.parseFloat(price) || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 0,
  });
  // Match Dressify EmailJS template (`Rs. 1,800`)
  return `Rs. ${formatted}`;
}

export function getOrderCostBreakdown(order = {}) {
  const items = order.items || [];
  const itemsSubtotal = items.reduce(
    (sum, i) =>
      sum + (Number.parseFloat(i.unitPrice) || 0) * (Number(i.quantity) || 0),
    0,
  );

  let shipping;
  if (order.shipping != null && order.shipping !== "") {
    shipping = Number.parseFloat(order.shipping) || 0;
  } else if (order.shippingCost != null && order.shippingCost !== "") {
    shipping = Number.parseFloat(order.shippingCost) || 0;
  } else {
    shipping = DEFAULT_SHIPPING_PKR;
  }

  const tax = Number.parseFloat(order.tax ?? 0) || 0;
  const discount = Number.parseFloat(order.discount ?? 0) || 0;
  const subtotal = Number.parseFloat(order.subtotal) || itemsSubtotal;
  const total =
    Number.parseFloat(order.totalAmount) ||
    subtotal + shipping + tax - discount;

  return {
    subtotal: Math.round(subtotal),
    shipping: Math.round(shipping),
    tax: Math.round(tax),
    discount: Math.round(discount),
    total: Math.round(total),
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function brandFromShop(shop) {
  const name =
    shop?.shopName || process.env.NEXT_PUBLIC_BRAND_NAME || "Dressify";
  const tagline =
    shop?.marketName ||
    process.env.NEXT_PUBLIC_BRAND_TAGLINE ||
    "Contemporary clothing";
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@dressify.com";
  const website =
    process.env.NEXT_PUBLIC_WEBSITE_URL || "https://dressifyclothing.com";
  return { name, tagline, supportEmail, website };
}

/**
 * Template params for EmailJS (+ html_content for the designed layout).
 */
export function formatOrderForEmail(order, shop) {
  const cost = getOrderCostBreakdown(order);
  const brand = brandFromShop(shop);
  const orderDate = order.orderDate || order.createdAt || new Date();
  const dateLabel = new Date(orderDate).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const statusLabel = STATUS_BADGE[order.status] || order.status || "Confirmed";
  const firstName = String(order.customer?.name || "there")
    .trim()
    .split(/\s+/)[0];

  const lineItems = (order.items || []).map((item) => {
    const qty = Number(item.quantity) || 0;
    const unit = Number(item.unitPrice) || 0;
    const size = item.size || "";
    const color = item.color || "";
    const meta = [color, size].filter(Boolean).join(" / ");
    return {
      image_url: item.imageUrl || "https://via.placeholder.com/72x72?text=Item",
      name: item.productName || "Product",
      units: qty,
      size,
      color,
      meta,
      size_label: size ? ` · Size: ${size}` : "",
      price: formatPricePkr(unit * qty),
    };
  });

  const params = {
    order_id: order.orderNumber,
    /** EmailJS template Subject field should be: {{subject}} */
    subject: `Order Confirmed #${order.orderNumber}!`,
    email: order.customer?.email || "",
    customer_name: order.customer?.name || "",
    customer_first_name: firstName,
    customer_phone: order.customer?.phone || "",
    shipping_address: order.shippingAddress || "",
    payment_method: order.paymentMethod || "COD",
    order_date: dateLabel,
    order_status: statusLabel,
    status_message:
      STATUS_MESSAGES[order.status] ||
      "We'll send you tracking information when the order ships.",
    brand_name: brand.name,
    brand_tagline: brand.tagline,
    support_email: brand.supportEmail,
    website_link: brand.website,
    order_link: `${brand.website.replace(/\/$/, "")}/order-success`,
    estimated_delivery: "3 – 5 business days",
    orders: lineItems,
    cost_subtotal: formatPricePkr(cost.subtotal),
    cost_shipping: formatPricePkr(cost.shipping),
    cost_tax: formatPricePkr(cost.tax),
    cost_discount:
      cost.discount > 0 ? `- ${formatPricePkr(cost.discount)}` : "",
    cost_total: formatPricePkr(cost.total),
    /** Nested cost — some older EmailJS templates use cost.shipping */
    cost: {
      shipping: formatPricePkr(cost.shipping),
      tax: formatPricePkr(cost.tax),
      total: formatPricePkr(cost.total),
    },
    currency: "Rs.",
  };

  params.html_content = buildOrderConfirmationHtml(params, lineItems, cost);
  return params;
}

/**
 * HTML matching the order-confirmation mockup (table layout for email clients).
 */
export function buildOrderConfirmationHtml(params, lineItems, cost) {
  const itemsHtml = (lineItems || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:14px 0;border-bottom:1px solid #ececec;vertical-align:top;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td width="72" style="vertical-align:top;">
                <img src="${escapeHtml(item.image_url)}" width="64" height="64" alt="" style="display:block;border-radius:8px;object-fit:cover;border:1px solid #eee;" />
              </td>
              <td style="padding-left:14px;vertical-align:top;">
                <div style="font-size:15px;font-weight:600;color:#111;line-height:1.35;">${escapeHtml(item.name)}</div>
                ${item.meta
          ? `<div style="margin-top:4px;font-size:13px;color:#777;">${escapeHtml(item.meta)}</div>`
          : ""
        }
                <div style="margin-top:4px;font-size:13px;color:#777;">Qty: ${escapeHtml(item.units)}</div>
              </td>
              <td style="vertical-align:top;text-align:right;white-space:nowrap;font-size:15px;font-weight:600;color:#111;">
                ${escapeHtml(item.price)}
              </td>
            </tr>
          </table>
        </td>
      </tr>`,
    )
    .join("");

  const discountRow =
    cost?.discount > 0
      ? `<tr>
          <td style="padding:6px 0;font-size:14px;color:#666;">Discount</td>
          <td style="padding:6px 0;font-size:14px;color:#111;text-align:right;">${escapeHtml(params.cost_discount)}</td>
        </tr>`
      : "";

  const taxRow =
    cost?.tax > 0
      ? `<tr>
          <td style="padding:6px 0;font-size:14px;color:#666;">Tax</td>
          <td style="padding:6px 0;font-size:14px;color:#111;text-align:right;">${escapeHtml(params.cost_tax)}</td>
        </tr>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Order confirmation</title>
</head>
<body style="margin:0;padding:0;background:#f3f3f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f3;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:#111111;padding:22px 28px;text-align:center;">
              <div style="font-size:20px;font-weight:700;letter-spacing:0.08em;color:#ffffff;text-transform:uppercase;">${escapeHtml(params.brand_name)}</div>
              <div style="margin-top:4px;font-size:12px;color:#cfcfcf;letter-spacing:0.04em;">${escapeHtml(params.brand_tagline)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px 8px;text-align:center;">
              <div style="display:inline-block;width:48px;height:48px;line-height:48px;border-radius:50%;background:#16a34a;color:#fff;font-size:24px;font-weight:700;">✓</div>
              <h1 style="margin:16px 0 6px;font-size:24px;line-height:1.25;font-weight:700;color:#111;">Thank You for Your Order!</h1>
              <p style="margin:0;font-size:14px;color:#666;">Your order has been successfully placed.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px 8px;">
              <p style="margin:0 0 10px;font-size:15px;color:#111;">Hi ${escapeHtml(params.customer_first_name)},</p>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#555;">
                Thanks for shopping with us. We're getting your order ready and will notify you when it ships.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;border-radius:10px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:13px;color:#666;margin-bottom:8px;"><strong style="color:#111;">Order number:</strong> #${escapeHtml(params.order_id)}</div>
                    <div style="font-size:13px;color:#666;margin-bottom:8px;"><strong style="color:#111;">Order date:</strong> ${escapeHtml(params.order_date)}</div>
                    <div style="font-size:13px;color:#666;">
                      <strong style="color:#111;">Order status:</strong>
                      <span style="display:inline-block;margin-left:6px;padding:2px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:600;">${escapeHtml(params.order_status)}</span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 4px;">
              <h2 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#111;">Order summary</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${itemsHtml}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 4px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:6px 0;font-size:14px;color:#666;">Subtotal</td>
                  <td style="padding:6px 0;font-size:14px;color:#111;text-align:right;">${escapeHtml(params.cost_subtotal)}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0;font-size:14px;color:#666;">Shipping</td>
                  <td style="padding:6px 0;font-size:14px;color:#111;text-align:right;">${escapeHtml(params.cost_shipping)}</td>
                </tr>
                ${discountRow}
                ${taxRow}
                <tr>
                  <td style="padding:12px 0 4px;font-size:16px;font-weight:700;color:#111;border-top:1px solid #ececec;">Total amount</td>
                  <td style="padding:12px 0 4px;font-size:16px;font-weight:700;color:#111;text-align:right;border-top:1px solid #ececec;">${escapeHtml(params.cost_total)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 8px;">
              <div style="font-size:13px;font-weight:700;color:#111;margin-bottom:6px;">Shipping address</div>
              <div style="font-size:14px;line-height:1.55;color:#555;">
                ${escapeHtml(params.customer_name)}<br />
                ${escapeHtml(params.shipping_address)}
              </div>
              <div style="margin-top:14px;font-size:13px;font-weight:700;color:#111;margin-bottom:4px;">Payment method</div>
              <div style="font-size:14px;color:#555;">${escapeHtml(params.payment_method)}</div>
              <div style="margin-top:14px;font-size:13px;font-weight:700;color:#111;margin-bottom:4px;">Estimated delivery</div>
              <div style="font-size:14px;color:#555;">${escapeHtml(params.estimated_delivery)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;">
              <a href="${escapeHtml(params.order_link)}" style="display:block;text-align:center;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;letter-spacing:0.04em;padding:14px 18px;border-radius:8px;">
                View Your Order →
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:4px 28px 24px;text-align:center;">
              <div style="font-size:13px;font-weight:700;color:#111;margin-bottom:4px;">Need help?</div>
              <div style="font-size:13px;color:#666;">
                Contact us at
                <a href="mailto:${escapeHtml(params.support_email)}" style="color:#111;font-weight:600;text-decoration:underline;">${escapeHtml(params.support_email)}</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#111111;padding:22px 28px;text-align:center;">
              <div style="font-size:14px;font-weight:700;letter-spacing:0.06em;color:#ffffff;text-transform:uppercase;">${escapeHtml(params.brand_name)}</div>
              <div style="margin-top:10px;font-size:12px;color:#9a9a9a;">© ${new Date().getFullYear()} ${escapeHtml(params.brand_name)}. All rights reserved.</div>
              <div style="margin-top:6px;font-size:11px;color:#777;">This email was sent regarding your recent purchase.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function getResendConfig() {
  const apiKey = String(process.env.RESEND_API_KEY || "").trim();
  if (!apiKey) return null;
  const from =
    String(process.env.EMAIL_FROM || "").trim() ||
    "Dressify <onboarding@resend.dev>";
  const replyTo =
    String(
      process.env.EMAIL_REPLY_TO || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "",
    ).trim() || undefined;
  return { apiKey, from, replyTo };
}

function getEmailJsConfig() {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;
  if (!serviceId || !templateId || !publicKey) {
    return null;
  }
  return { serviceId, templateId, publicKey, privateKey };
}

/**
 * Preferred: Resend (domain SPF/DKIM → inbox).
 * Fallback: EmailJS (often spam with free Gmail).
 */
async function sendTransactionalEmail({ to, subject, html, templateParams }) {
  const resend = getResendConfig();
  if (resend) {
    const payload = {
      from: resend.from,
      to: [to],
      subject,
      html,
    };
    if (resend.replyTo) payload.reply_to = resend.replyTo;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resend.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data?.message ||
        data?.error?.message ||
        `Resend failed (${res.status})`,
      );
    }
    return {
      ok: true,
      provider: "resend",
      id: data?.id || null,
      to,
      subject,
    };
  }

  const cfg = getEmailJsConfig();
  if (!cfg) {
    return {
      skipped: true,
      reason:
        "No email provider — set RESEND_API_KEY (+ EMAIL_FROM) or EMAILJS_*",
    };
  }

  const body = {
    service_id: cfg.serviceId,
    template_id: cfg.templateId,
    user_id: cfg.publicKey,
    template_params: templateParams,
  };
  if (cfg.privateKey) body.accessToken = cfg.privateKey;

  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `EmailJS send failed (${res.status})`);
  }

  return { ok: true, provider: "emailjs", to, subject };
}

function posAdminBaseUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/$/, "");
  }
  return "http://localhost:3001";
}

/**
 * Resolve where to send the shop-owner new-order alert.
 * Priority: OWNER_NOTIFY_EMAIL → owner user email → NEXT_PUBLIC_SUPPORT_EMAIL
 */
export function resolveOwnerNotifyEmail(shop, ownerUser) {
  const fromEnv = String(process.env.OWNER_NOTIFY_EMAIL || "").trim();
  if (fromEnv) return fromEnv;
  const fromUser = String(ownerUser?.email || "").trim();
  if (fromUser) return fromUser;
  const fromSupport = String(
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "",
  ).trim();
  if (fromSupport) return fromSupport;
  return null;
}

export function buildOwnerNewOrderHtml(params, lineItems) {
  const itemsHtml = (lineItems || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #ececec;font-size:14px;color:#111;">
          ${escapeHtml(item.name)}
          ${item.meta
          ? `<div style="font-size:12px;color:#777;margin-top:2px;">${escapeHtml(item.meta)}</div>`
          : ""
        }
          <div style="font-size:12px;color:#777;">Qty: ${escapeHtml(item.units)}</div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #ececec;font-size:14px;font-weight:600;text-align:right;color:#111;white-space:nowrap;">
          ${escapeHtml(item.price)}
        </td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>New website order</title>
</head>
<body style="margin:0;padding:0;background:#f3f3f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f3;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:#111111;padding:22px 28px;text-align:center;">
              <div style="font-size:20px;font-weight:700;letter-spacing:0.08em;color:#ffffff;text-transform:uppercase;">${escapeHtml(params.brand_name)}</div>
              <div style="margin-top:4px;font-size:12px;color:#cfcfcf;">New website order</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;text-align:center;">
              <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#111;">New order received</h1>
              <p style="margin:0;font-size:14px;color:#666;">A customer placed an order on your website.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;border-radius:10px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:13px;color:#666;margin-bottom:8px;"><strong style="color:#111;">Order number:</strong> #${escapeHtml(params.order_id)}</div>
                    <div style="font-size:13px;color:#666;margin-bottom:8px;"><strong style="color:#111;">Order date:</strong> ${escapeHtml(params.order_date)}</div>
                    <div style="font-size:13px;color:#666;margin-bottom:8px;"><strong style="color:#111;">Total:</strong> ${escapeHtml(params.cost_total)}</div>
                    <div style="font-size:13px;color:#666;"><strong style="color:#111;">Payment:</strong> ${escapeHtml(params.payment_method)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px;">
              <div style="font-size:13px;font-weight:700;color:#111;margin-bottom:6px;">Customer</div>
              <div style="font-size:14px;line-height:1.55;color:#555;">
                ${escapeHtml(params.customer_name)}<br />
                ${escapeHtml(params.customer_email || params.email)}<br />
                ${escapeHtml(params.customer_phone || "—")}<br />
                ${escapeHtml(params.shipping_address)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 4px;">
              <h2 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#111;">Items</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${itemsHtml}
              </table>
              <div style="margin-top:12px;font-size:16px;font-weight:700;text-align:right;">Total ${escapeHtml(params.cost_total)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;">
              <a href="${escapeHtml(params.pos_order_link)}" style="display:block;text-align:center;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;letter-spacing:0.04em;padding:14px 18px;border-radius:8px;">
                Open in POS → Online orders
              </a>
            </td>
          </tr>
          <tr>
            <td style="background:#111111;padding:18px 28px;text-align:center;">
              <div style="font-size:12px;color:#9a9a9a;">Owner alert · ${escapeHtml(params.brand_name)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Customer order confirmation.
 * Prefer Resend (RESEND_API_KEY). Fallback EmailJS if Resend not set.
 */
export async function sendOrderConfirmationEmail(order, shop) {
  const email = order?.customer?.email;
  if (!email) {
    throw new Error("Customer email is required");
  }

  const templateParams = formatOrderForEmail(order, shop);
  return sendTransactionalEmail({
    to: email,
    subject: templateParams.subject,
    html: templateParams.html_content,
    templateParams,
  });
}

/**
 * Alert shop owner that a new website order arrived.
 */
export async function sendOwnerNewOrderEmail(order, shop, ownerEmail) {
  const to = String(ownerEmail || "").trim();
  if (!to) {
    return {
      skipped: true,
      reason:
        "Owner notify email not set (OWNER_NOTIFY_EMAIL, owner user email, or NEXT_PUBLIC_SUPPORT_EMAIL)",
    };
  }

  const customerParams = formatOrderForEmail(order, shop);
  const lineItems = customerParams.orders || [];
  const subject = `New website order #${order.orderNumber}`;
  const params = {
    ...customerParams,
    subject,
    customer_email: customerParams.email,
    email: to,
    to_email: to,
    owner_email: to,
    alert_type: "new_order",
    pos_order_link: `${posAdminBaseUrl()}/online-orders`,
  };
  params.html_content = buildOwnerNewOrderHtml(params, lineItems);

  return sendTransactionalEmail({
    to,
    subject,
    html: params.html_content,
    templateParams: params,
  });
}

export { DEFAULT_SHIPPING_PKR, STATUS_MESSAGES, STATUS_BADGE };
