import mongoose from "mongoose";
import OnlineOrder from "@/models/OnlineOrder";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import StockMovement from "@/models/StockMovement";
import Shop from "@/models/Shop";
import User from "@/models/User";
import { isShopAccessActive } from "@/lib/permissions";
import {
  ensureCostLayers,
  removeFromCostLayers,
  applyLayersToVariant,
} from "@/lib/cost-layers";
import {
  DEFAULT_SHIPPING_PKR,
  getOrderCostBreakdown,
  resolveOwnerNotifyEmail,
  sendOrderConfirmationEmail,
  sendOwnerNewOrderEmail,
} from "@/lib/order-email";

const NEXT_STATUS = {
  Pending: "Accepted",
  Accepted: "Shipped",
  Shipped: "Delivered",
  Delivered: null,
  Cancelled: null,
};

export function getNextOrderStatus(status) {
  return NEXT_STATUS[status] || null;
}

async function assertShopPublic(shopId) {
  if (!shopId || !mongoose.Types.ObjectId.isValid(String(shopId))) {
    throw new Error("Valid shopId is required");
  }
  const shop = await Shop.findById(shopId)
    .select(
      "shopName marketName phone accessStatus accessEndDate ownerUserId ownerName",
    )
    .lean();
  if (!shop) throw new Error("Shop not found");
  if (!isShopAccessActive(shop)) throw new Error("Shop catalog unavailable");
  return shop;
}

async function notifyOwnerNewOrder(order, shop) {
  let ownerUser = null;
  if (shop?.ownerUserId) {
    ownerUser = await User.findById(shop.ownerUserId)
      .select("email name")
      .lean();
  }
  const ownerEmail = resolveOwnerNotifyEmail(shop, ownerUser);
  try {
    return await sendOwnerNewOrderEmail(order, shop, ownerEmail);
  } catch (err) {
    return { error: err.message };
  }
}

async function markConfirmationEmailSent(orderId) {
  const updated = await OnlineOrder.findByIdAndUpdate(
    orderId,
    {
      $set: {
        confirmationEmailSent: true,
        confirmationEmailSentAt: new Date(),
      },
      $inc: { confirmationEmailCount: 1 },
    },
    { new: true },
  ).lean();
  return updated;
}

export async function createOnlineOrder(data) {
  const shop = await assertShopPublic(data.shopId);

  const items = (data.items || []).map((item) => ({
    productId: item.productId || null,
    productVariantId: item.productVariantId || null,
    productName: item.productName || "Product",
    sku: item.sku || null,
    color: item.color || null,
    size: item.size || null,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    imageUrl: item.imageUrl || null,
  }));

  const computed = getOrderCostBreakdown({
    items,
    subtotal: data.subtotal,
    shipping: data.shipping ?? DEFAULT_SHIPPING_PKR,
    tax: data.tax ?? 0,
    totalAmount: data.totalAmount,
  });

  const orderNumber = `ORD-${Date.now()}`;
  const order = await OnlineOrder.create({
    shopId: data.shopId,
    orderNumber,
    orderDate: new Date(),
    status: "Pending",
    customer: {
      name: data.customer.name,
      email: data.customer.email,
      phone: data.customer.phone || null,
    },
    shippingAddress: data.shippingAddress,
    paymentMethod: data.paymentMethod || "COD",
    paymentStatus: "Unpaid",
    items,
    subtotal: computed.subtotal,
    shipping: computed.shipping,
    tax: computed.tax,
    totalAmount: computed.total,
    confirmationEmailSent: false,
    confirmationEmailSentAt: null,
    confirmationEmailCount: 0,
  });

  let emailResult = null;
  let ownerEmailResult = null;
  let orderOut = order.toObject();
  if (data.sendEmail !== false) {
    try {
      emailResult = await sendOrderConfirmationEmail(orderOut, shop);
      if (emailResult?.ok) {
        orderOut = await markConfirmationEmailSent(order._id);
      }
    } catch (err) {
      emailResult = {
        error: err.message,
        to: orderOut?.customer?.email || null,
      };
    }
  }

  // EmailJS free plan ~1 req/sec — wait before owner alert
  await new Promise((r) => setTimeout(r, 1200));

  // Always try owner alert on new website orders (independent of customer email)
  ownerEmailResult = await notifyOwnerNewOrder(orderOut, shop);

  return {
    order: orderOut,
    email: emailResult,
    ownerEmail: ownerEmailResult,
  };
}

export async function listOnlineOrders(shopId, { status, q } = {}) {
  const query = { shopId };
  if (status && status !== "All") query.status = status;

  let orders = await OnlineOrder.find(query).sort({ createdAt: -1 }).lean();

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    orders = orders.filter((o) => {
      const blob = [
        o.orderNumber,
        o.customer?.name,
        o.customer?.email,
        o.customer?.phone,
        o.shippingAddress,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(term);
    });
  }

  return orders.map((o) => ({
    ...o,
    id: String(o._id),
    nextStatus: getNextOrderStatus(o.status),
  }));
}

export async function getOnlineOrder(shopId, orderId) {
  const order = await OnlineOrder.findOne({ _id: orderId, shopId }).lean();
  if (!order) return null;
  const items = await enrichOrderItemsFromProducts(shopId, order.items || [], {
    forceProductDetails: true,
  });
  return {
    ...order,
    items,
    id: String(order._id),
    nextStatus: getNextOrderStatus(order.status),
  };
}

async function findVariantForOrderItem(shopId, item) {
  if (
    item.productVariantId &&
    mongoose.Types.ObjectId.isValid(String(item.productVariantId))
  ) {
    const byId = await ProductVariant.findOne({
      _id: item.productVariantId,
      shopId,
      isActive: true,
    });
    if (byId) return byId;
  }

  if (
    !item.productId ||
    !mongoose.Types.ObjectId.isValid(String(item.productId))
  ) {
    return null;
  }

  const query = {
    shopId,
    productId: item.productId,
    isActive: true,
  };
  if (item.size != null && String(item.size).trim() !== "") {
    query.size = String(item.size).trim();
  }
  if (item.color != null && String(item.color).trim() !== "") {
    query.color = new RegExp(`^${String(item.color).trim()}$`, "i");
  }

  let variant = await ProductVariant.findOne(query);
  if (!variant && item.size) {
    variant = await ProductVariant.findOne({
      shopId,
      productId: item.productId,
      isActive: true,
      size: String(item.size).trim(),
    });
  }
  if (!variant) {
    const variants = await ProductVariant.find({
      shopId,
      productId: item.productId,
      isActive: true,
    });
    if (variants.length === 1) return variants[0];
  }
  return variant;
}

async function deductStockForOrder(shopId, userId, order) {
  if (order.stockDeducted) return;

  for (const item of order.items || []) {
    const qty = Number(item.quantity) || 0;
    if (qty < 1) continue;

    const variant = await findVariantForOrderItem(shopId, item);
    if (!variant) {
      throw new Error(
        `No stock variant found for ${item.productName || "item"} (${item.size || "no size"})`,
      );
    }
    if ((variant.stockQuantity || 0) < qty) {
      throw new Error(
        `Not enough stock for ${item.productName || "item"} size ${item.size || "-"} (have ${variant.stockQuantity || 0})`,
      );
    }

    const layers = ensureCostLayers(variant);
    const { layers: nextLayers } = removeFromCostLayers(layers, qty, null);
    applyLayersToVariant(variant, nextLayers);
    await variant.save();

    await StockMovement.create({
      shopId,
      productVariantId: variant._id,
      movementType: "SALE",
      quantity: qty,
      note: `Online order ${order.orderNumber}`,
      createdByUserId: userId || undefined,
    });
  }
}

async function restockOrder(shopId, userId, order) {
  if (!order.stockDeducted) return;

  for (const item of order.items || []) {
    const qty = Number(item.quantity) || 0;
    if (qty < 1) continue;
    const variant = await findVariantForOrderItem(shopId, item);
    if (!variant) continue;

    variant.stockQuantity = Number(variant.stockQuantity || 0) + qty;
    await variant.save();
    await StockMovement.create({
      shopId,
      productVariantId: variant._id,
      movementType: "RETURN",
      quantity: qty,
      note: `Online order cancelled ${order.orderNumber}`,
      createdByUserId: userId || undefined,
    });
  }
}

export async function updateOnlineOrderStatus(
  shopId,
  userId,
  { id, status, trackingNumber, notes },
) {
  const order = await OnlineOrder.findOne({ _id: id, shopId });
  if (!order) throw new Error("Order not found");

  const prev = order.status;
  if (prev === status) {
    return {
      order: order.toObject(),
      nextStatus: getNextOrderStatus(status),
    };
  }

  if (prev === "Pending" && status === "Accepted") {
    await deductStockForOrder(shopId, userId, order);
    order.stockDeducted = true;
  }

  if (status === "Cancelled" && order.stockDeducted && prev !== "Cancelled") {
    await restockOrder(shopId, userId, order);
    order.stockDeducted = false;
  }

  if (status === "Shipped" && !trackingNumber && !order.trackingNumber) {
    order.trackingNumber = `TRACK-${Date.now()}`;
  }
  if (trackingNumber !== undefined && trackingNumber !== null) {
    order.trackingNumber = trackingNumber;
  }
  if (notes !== undefined) order.notes = notes;

  order.status = status;
  await order.save();

  return {
    order: order.toObject(),
    nextStatus: getNextOrderStatus(status),
  };
}

export async function resendOnlineOrderEmail(shopId, orderId) {
  const order = await OnlineOrder.findOne({ _id: orderId, shopId }).lean();
  if (!order) throw new Error("Order not found");

  const shop = await Shop.findById(shopId)
    .select("shopName marketName phone")
    .lean();

  const items = await enrichOrderItemsFromProducts(shopId, order.items || [], {
    forceProductDetails: true,
  });
  const email = await sendOrderConfirmationEmail({ ...order, items }, shop);

  if (email?.ok) {
    const updated = await markConfirmationEmailSent(orderId);
    return { email, order: updated };
  }

  return { email, order };
}

/**
 * Enrich order lines from Product (image, type, article, colour photo).
 * @param {{ forceProductDetails?: boolean }} [opts]
 */
export async function enrichOrderItemsFromProducts(shopId, items, opts = {}) {
  const force = !!opts.forceProductDetails;
  const out = [];
  for (const item of items) {
    const copy = { ...item };
    if (
      copy.productId &&
      mongoose.Types.ObjectId.isValid(String(copy.productId)) &&
      (force ||
        !copy.productName ||
        !copy.imageUrl ||
        !copy.sku ||
        !copy.productType)
    ) {
      const p = await Product.findOne({
        _id: copy.productId,
        shopId,
      })
        .select(
          "productName images articleNo productType description websiteColors onlineSalePrice defaultSalePrice",
        )
        .lean();
      if (p) {
        copy.productName = copy.productName || p.productName;
        copy.sku = copy.sku || p.articleNo || null;
        copy.productType = copy.productType || p.productType || null;
        copy.description = p.description || null;

        const colorName = copy.color
          ? String(copy.color).trim().toLowerCase()
          : "";
        const colorMatch = colorName
          ? (p.websiteColors || []).find(
              (c) =>
                String(c.name || "")
                  .trim()
                  .toLowerCase() === colorName,
            )
          : null;

        copy.imageUrl =
          copy.imageUrl ||
          colorMatch?.imageUrl ||
          (Array.isArray(p.images) && p.images[0] ? p.images[0] : null);

        copy.colorHex = colorMatch?.hex || copy.colorHex || null;
        if (copy.unitPrice == null || copy.unitPrice === "") {
          copy.unitPrice =
            p.onlineSalePrice != null ? p.onlineSalePrice : p.defaultSalePrice;
        }
      }
    }
    out.push(copy);
  }
  return out;
}
