import mongoose from "mongoose";
import Supplier from "@/models/Supplier";
import Purchase from "@/models/Purchase";
import PurchasePayment from "@/models/PurchasePayment";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";

function paymentStatusFor(total, amountPaid) {
  const paid = Number(amountPaid || 0);
  const t = Number(total || 0);
  if (paid <= 0.0001) return "UNPAID";
  if (paid + 0.0001 >= t) return "PAID";
  return "PARTIAL";
}

async function nextPurchaseInvoiceNo(shopId) {
  const count = await Purchase.countDocuments({ shopId });
  return `PUR-${String(count + 1).padStart(5, "0")}`;
}

export async function listSuppliers(shopId) {
  const suppliers = await Supplier.find({ shopId }).sort({ name: 1 }).lean();
  const shopOid = new mongoose.Types.ObjectId(String(shopId));

  const dues = await Purchase.aggregate([
    {
      $match: {
        shopId: shopOid,
        paymentStatus: { $in: ["UNPAID", "PARTIAL"] },
      },
    },
    {
      $group: {
        _id: "$supplierId",
        due: {
          $sum: { $subtract: ["$total", { $ifNull: ["$amountPaid", 0] }] },
        },
        openBills: { $sum: 1 },
      },
    },
  ]);
  const dueMap = Object.fromEntries(
    dues.map((d) => [String(d._id), { due: d.due, openBills: d.openBills }]),
  );

  const productCounts = await Product.aggregate([
    { $match: { shopId: shopOid, supplierId: { $ne: null } } },
    { $group: { _id: "$supplierId", productCount: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(
    productCounts.map((c) => [String(c._id), c.productCount]),
  );

  return suppliers.map((s) => ({
    ...s,
    due: dueMap[String(s._id)]?.due || 0,
    openBills: dueMap[String(s._id)]?.openBills || 0,
    productCount: countMap[String(s._id)] || 0,
  }));
}

export async function createSupplier(shopId, data) {
  return Supplier.create({
    shopId,
    name: data.name.trim(),
    phone: data.phone?.trim() || "",
    note: data.note?.trim() || "",
  });
}

export async function updateSupplier(shopId, id, data) {
  const supplier = await Supplier.findOneAndUpdate(
    { _id: id, shopId },
    {
      name: data.name.trim(),
      phone: data.phone?.trim() || "",
      note: data.note?.trim() || "",
    },
    { new: true },
  );
  if (!supplier) throw new Error("Supplier not found");
  return supplier;
}

export async function deleteSupplier(shopId, id) {
  const open = await Purchase.countDocuments({
    shopId,
    supplierId: id,
    paymentStatus: { $in: ["UNPAID", "PARTIAL"] },
  });
  if (open > 0) {
    throw new Error(`Cannot delete: ${open} open purchase bill(s)`);
  }
  const inUse = await Product.countDocuments({ shopId, supplierId: id });
  if (inUse > 0) {
    throw new Error(
      `Cannot delete: ${inUse} product(s) still use this supplier`,
    );
  }
  const result = await Supplier.deleteOne({ _id: id, shopId });
  if (!result.deletedCount) throw new Error("Supplier not found");
  return { ok: true };
}

export async function getSupplierDetail(shopId, supplierId) {
  const supplier = await Supplier.findOne({ _id: supplierId, shopId }).lean();
  if (!supplier) return null;

  const products = await Product.find({ shopId, supplierId })
    .select("productName articleNo defaultPurchasePrice isActive")
    .sort({ productName: 1 })
    .lean();

  const purchases = await Purchase.find({ shopId, supplierId })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const variantIds = [
    ...new Set(purchases.map((p) => String(p.productVariantId))),
  ];
  const variants = variantIds.length
    ? await ProductVariant.find({ _id: { $in: variantIds }, shopId })
        .select("color size")
        .lean()
    : [];
  const variantMap = Object.fromEntries(
    variants.map((v) => [String(v._id), v]),
  );

  const productIds = [...new Set(purchases.map((p) => String(p.productId)))];
  const purchaseProducts = productIds.length
    ? await Product.find({ _id: { $in: productIds }, shopId })
        .select("productName articleNo")
        .lean()
    : [];
  const productMap = Object.fromEntries(
    purchaseProducts.map((p) => [String(p._id), p]),
  );

  const payments = await PurchasePayment.find({ shopId, supplierId })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  const purchaseById = Object.fromEntries(
    purchases.map((p) => [String(p._id), p]),
  );

  const due = purchases.reduce((sum, p) => {
    if (p.paymentStatus === "PAID") return sum;
    return sum + Math.max(0, Number(p.total) - Number(p.amountPaid || 0));
  }, 0);

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

  return {
    supplier,
    products,
    due,
    totalPaid,
    purchases: purchases.map((p) => ({
      ...p,
      productName: productMap[String(p.productId)]?.productName || "—",
      articleNo: productMap[String(p.productId)]?.articleNo || null,
      color: variantMap[String(p.productVariantId)]?.color ?? null,
      size: variantMap[String(p.productVariantId)]?.size ?? null,
      balance: Math.max(0, Number(p.total) - Number(p.amountPaid || 0)),
    })),
    payments: payments.map((p) => ({
      ...p,
      invoiceNo: purchaseById[String(p.purchaseId)]?.invoiceNo || null,
    })),
  };
}

/** Create purchase bill after stock-in from a supplier */
export async function createPurchaseFromStockIn(
  shopId,
  userId,
  {
    supplierId,
    productId,
    productVariantId,
    quantity,
    unitCost,
    amountPaidNow = 0,
    note = "",
  },
) {
  const supplier = await Supplier.findOne({ _id: supplierId, shopId }).lean();
  if (!supplier) throw new Error("Supplier not found");

  const qty = Number(quantity);
  const cost = Number(unitCost);
  if (!(qty >= 1) || !(cost >= 0)) {
    throw new Error("Invalid purchase quantity or cost");
  }

  const total = qty * cost;
  let amountPaid = Number(amountPaidNow || 0);
  if (amountPaid < 0) amountPaid = 0;
  if (amountPaid > total) amountPaid = total;
  const paymentStatus = paymentStatusFor(total, amountPaid);
  const invoiceNo = await nextPurchaseInvoiceNo(shopId);

  const purchase = await Purchase.create({
    shopId,
    supplierId,
    productId,
    productVariantId,
    invoiceNo,
    quantity: qty,
    unitCost: cost,
    total,
    amountPaid,
    paymentStatus,
    note: note || "",
    createdByUserId: userId,
    paidAt: paymentStatus === "PAID" ? new Date() : null,
  });

  if (amountPaid > 0) {
    await PurchasePayment.create({
      shopId,
      supplierId,
      purchaseId: purchase._id,
      amount: amountPaid,
      paymentMethod: "CASH",
      note: "Opening payment at stock-in",
      createdByUserId: userId,
    });
  }

  // Keep product linked to this supplier
  await Product.updateOne({ _id: productId, shopId }, { $set: { supplierId } });

  return purchase;
}

/** Pay supplier — apply FIFO to oldest open bills */
export async function addSupplierPayment(shopId, userId, data) {
  const supplier = await Supplier.findOne({
    _id: data.supplierId,
    shopId,
  }).lean();
  if (!supplier) throw new Error("Supplier not found");

  const amount = Number(data.amount);
  if (!(amount > 0)) throw new Error("Amount must be greater than 0");

  const open = await Purchase.find({
    shopId,
    supplierId: data.supplierId,
    paymentStatus: { $in: ["UNPAID", "PARTIAL"] },
  }).sort({ createdAt: 1 });

  const totalDue = open.reduce(
    (s, p) => s + Math.max(0, Number(p.total) - Number(p.amountPaid || 0)),
    0,
  );
  if (amount > totalDue + 0.0001) {
    throw new Error(`Amount cannot exceed supplier due ${totalDue}`);
  }

  let remaining = amount;
  const createdPayments = [];

  for (const purchase of open) {
    if (remaining <= 0.0001) break;
    const balance = Math.max(
      0,
      Number(purchase.total) - Number(purchase.amountPaid || 0),
    );
    if (balance <= 0) continue;

    const pay = Math.min(remaining, balance);
    const payment = await PurchasePayment.create({
      shopId,
      supplierId: data.supplierId,
      purchaseId: purchase._id,
      amount: pay,
      paymentMethod: data.paymentMethod,
      note: data.note || "",
      createdByUserId: userId,
    });
    createdPayments.push(payment);

    const nextPaid = Number(purchase.amountPaid || 0) + pay;
    purchase.amountPaid = nextPaid;
    purchase.paymentStatus = paymentStatusFor(purchase.total, nextPaid);
    if (purchase.paymentStatus === "PAID") {
      purchase.paidAt = new Date();
    }
    await purchase.save();
    remaining -= pay;
  }

  const refreshed = await getSupplierDetail(shopId, data.supplierId);
  return {
    payments: createdPayments,
    due: refreshed?.due || 0,
    supplier: refreshed?.supplier,
  };
}
