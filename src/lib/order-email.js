const DEFAULT_SHIPPING_PKR = 249;

const STATUS_MESSAGES = {
  Pending: "We've received your order and will process it soon.",
  Accepted: "We've accepted your order and will process it shortly.",
  Shipped:
    "Your order has been shipped! Tracking details are included below when available.",
  Delivered:
    "Thank you for your order. Your order has been delivered. Happy shopping!",
};

export function formatPricePkr(price) {
  return `Rs. ${(Number.parseFloat(price) || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 0,
  })}`;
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
  const subtotal = Number.parseFloat(order.subtotal) || itemsSubtotal;
  const total =
    Number.parseFloat(order.totalAmount) || subtotal + shipping + tax;

  return {
    subtotal: Math.round(subtotal),
    shipping: Math.round(shipping),
    tax: Math.round(tax),
    total: Math.round(total),
  };
}

export function formatOrderForEmail(order, websiteLink) {
  const cost = getOrderCostBreakdown(order);
  const orderDate = order.orderDate || order.createdAt || new Date();
  const dateLabel = new Date(orderDate).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return {
    order_id: order.orderNumber,
    email: order.customer?.email || "",
    customer_name: order.customer?.name || "",
    customer_phone: order.customer?.phone || "",
    shipping_address: order.shippingAddress || "",
    payment_method: order.paymentMethod || "COD",
    order_date: dateLabel,
    status_message:
      STATUS_MESSAGES[order.status] ||
      "We'll send you tracking information when the order ships.",
    website_link: websiteLink || process.env.NEXT_PUBLIC_WEBSITE_URL || "",
    orders: (order.items || []).map((item) => {
      const qty = Number(item.quantity) || 0;
      const unit = Number(item.unitPrice) || 0;
      const size = item.size || "";
      return {
        image_url:
          item.imageUrl || "https://via.placeholder.com/64?text=Product",
        name: item.productName || "Product",
        units: qty,
        size,
        size_label: size ? ` · Size: ${size}` : "",
        price: formatPricePkr(unit * qty),
      };
    }),
    cost_shipping: formatPricePkr(cost.shipping),
    cost_tax: formatPricePkr(cost.tax),
    cost_total: formatPricePkr(cost.total),
  };
}

/**
 * Send via EmailJS REST (optional). Needs env:
 * EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY
 * Optional: EMAILJS_PRIVATE_KEY for server sends
 */
export async function sendOrderConfirmationEmail(order) {
  const email = order?.customer?.email;
  if (!email) {
    throw new Error("Customer email is required");
  }

  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;

  if (!serviceId || !templateId || !publicKey) {
    return {
      skipped: true,
      reason: "EmailJS not configured (set EMAILJS_* env vars)",
    };
  }

  const templateParams = formatOrderForEmail(order);
  const body = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: templateParams,
  };
  if (privateKey) body.accessToken = privateKey;

  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Email send failed (${res.status})`);
  }

  return { ok: true };
}

export { DEFAULT_SHIPPING_PKR, STATUS_MESSAGES };
