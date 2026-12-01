import mongoose from "mongoose";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Brand from "@/models/Brand";
import Category from "@/models/Category";
import Sale from "@/models/Sale";
import SaleItem from "@/models/SaleItem";
import SalePayment from "@/models/SalePayment";
import StockMovement from "@/models/StockMovement";
import {
  ensureCostLayers,
  addToCostLayers,
  removeFromCostLayers,
  applyLayersToVariant,
  normalizeUnitCost,
} from "@/lib/cost-layers";

function paymentStatusFor(total, amountPaid) {
  const paid = Number(amountPaid || 0);
  const tot = Number(total || 0);
  if (paid <= 0) return "UNPAID";
  if (paid + 0.0001 >= tot) return "PAID";
  return "PARTIAL";
}

async function nextInvoiceNo(shopId) {
  const count = await Sale.countDocuments({ shopId });
  const n = String(count + 1).padStart(5, "0");
  const date = new Date();
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  return `INV-${ymd}-${n}`;
}

export async function createSale(shopId, userId, payload) {
  const deducted = [];
  const lineDocs = [];
  let subtotal = 0;

  try {
    for (const item of payload.items) {
      const variant = await ProductVariant.findOne({
        _id: item.productVariantId,
        shopId,
        isActive: true,
      });

      if (!variant) throw new Error("Product variant not found");
      if ((variant.stockQuantity || 0) < item.quantity) {
        throw new Error("Not enough stock available.");
      }

      const layers = ensureCostLayers(variant);
      const { layers: nextLayers, removedCost } = removeFromCostLayers(
        layers,
        item.quantity,
        null,
      );
      applyLayersToVariant(variant, nextLayers);
      await variant.save();

      deducted.push({
        productVariantId: variant._id,
        quantity: item.quantity,
        unitCost: removedCost,
      });

      const product = await Product.findOne({
        _id: variant.productId,
        shopId,
      }).lean();

      if (!product) throw new Error("Product not found");

      let brandName;
      let categoryName;
      if (product.brandId) {
        const brand = await Brand.findById(product.brandId).lean();
        brandName = brand?.name;
      }
      if (product.categoryId) {
        const category = await Category.findById(product.categoryId).lean();
        categoryName = category?.name;
      }

      const purchaseUnitPrice = Number(
        removedCost || variant.purchasePrice || 0,
      );
      const originalUnitPrice = variant.defaultSalePrice;
      const finalUnitPrice = item.finalUnitPrice;
      const lineTotal = item.quantity * finalUnitPrice;
      subtotal += lineTotal;

      lineDocs.push({
        shopId,
        productId: product._id,
        productVariantId: variant._id,
        productSnapshot: {
          productName: product.productName,
          articleNo: product.articleNo,
          brandName,
          categoryName,
          color: variant.color ?? null,
          size: variant.size ?? null,
        },
        quantity: item.quantity,
        purchaseUnitPrice,
        originalUnitPrice,
        finalUnitPrice,
        lineTotal,
      });
    }

    const discountAmount = payload.discountAmount || 0;
    const total = Math.max(0, subtotal - discountAmount);
    const invoiceNo = await nextInvoiceNo(shopId);
    const isCredit = payload.paymentMethod === "CREDIT";
    let amountPaid = isCredit ? Number(payload.amountPaidNow || 0) : total;
    if (amountPaid > total) amountPaid = total;
    if (!isCredit) amountPaid = total;
    const paymentStatus = isCredit
      ? paymentStatusFor(total, amountPaid)
      : "PAID";

    const sale = await Sale.create({
      shopId,
      invoiceNo,
      soldByUserId: userId,
      customerName: payload.customerName || undefined,
      customerPhone: payload.customerPhone || undefined,
      customerEmail: payload.customerEmail || undefined,
      subtotal,
      discountAmount,
      total,
      amountPaid,
      paymentMethod: payload.paymentMethod,
      paymentStatus,
      paidAt: paymentStatus === "PAID" ? new Date() : null,
    });

    if (isCredit && amountPaid > 0) {
      await SalePayment.create({
        shopId,
        saleId: sale._id,
        amount: amountPaid,
        paymentMethod: "CASH",
        note: "Opening payment at sale",
        createdByUserId: userId,
      });
    }

    const itemsWithSale = lineDocs.map((l) => ({ ...l, saleId: sale._id }));
    await SaleItem.insertMany(itemsWithSale);

    await StockMovement.insertMany(
      lineDocs.map((l) => ({
        shopId,
        productVariantId: l.productVariantId,
        movementType: "SALE",
        quantity: l.quantity,
        note: `Sale ${invoiceNo}`,
        createdByUserId: userId,
      })),
    );

    return { sale, items: itemsWithSale };
  } catch (err) {
    for (const d of deducted) {
      const v = await ProductVariant.findOne({
        _id: d.productVariantId,
        shopId,
      });
      if (!v) continue;
      const layers = addToCostLayers(
        ensureCostLayers(v),
        d.quantity,
        d.unitCost ?? v.purchasePrice,
      );
      applyLayersToVariant(v, layers);
      await v.save();
    }
    throw err;
  }
}

export async function getSaleById(shopId, saleId) {
  const sale = await Sale.findOne({ _id: saleId, shopId }).lean();
  if (!sale) return null;
  const items = await SaleItem.find({ saleId, shopId }).lean();
  const payments = await SalePayment.find({ saleId, shopId })
    .sort({ createdAt: 1 })
    .lean();
  const amountPaid = Number(sale.amountPaid || 0);
  const balance = Math.max(0, Number(sale.total || 0) - amountPaid);
  return { sale, items, payments, balance };
}

export async function listSales(
  shopId,
  { from, to, limit = 50, customerName, customerPhone, paymentFilter } = {},
) {
  const query = { shopId };
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }
  if (customerName?.trim()) {
    query.customerName = {
      $regex: customerName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  }
  if (customerPhone?.trim()) {
    query.customerPhone = {
      $regex: customerPhone.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  }
  if (paymentFilter === "credit") {
    query.paymentMethod = "CREDIT";
  } else if (paymentFilter === "paid") {
    query.paymentStatus = "PAID";
  } else if (paymentFilter === "unpaid") {
    query.paymentStatus = { $in: ["UNPAID", "PARTIAL"] };
  } else if (paymentFilter === "partial") {
    query.paymentStatus = "PARTIAL";
  }

  return Sale.find(query).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function salesSummary(shopId, { from, to } = {}) {
  const match = { shopId: new mongoose.Types.ObjectId(shopId) };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const [agg] = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalSales: { $sum: "$total" },
        count: { $sum: 1 },
      },
    },
  ]);

  const itemMatch = { shopId: new mongoose.Types.ObjectId(shopId) };
  if (from || to) {
    itemMatch.createdAt = {};
    if (from) itemMatch.createdAt.$gte = new Date(from);
    if (to) itemMatch.createdAt.$lte = new Date(to);
  }

  const [itemAgg] = await SaleItem.aggregate([
    { $match: itemMatch },
    {
      $group: {
        _id: null,
        soldQty: { $sum: "$quantity" },
        soldRevenue: { $sum: "$lineTotal" },
        soldCost: {
          $sum: {
            $multiply: ["$quantity", { $ifNull: ["$purchaseUnitPrice", 0] }],
          },
        },
      },
    },
  ]);

  const productIds = (await Product.find({ shopId }).select("_id").lean()).map(
    (p) => p._id,
  );
  const variants = productIds.length
    ? await ProductVariant.find({
        shopId,
        isActive: true,
        productId: { $in: productIds },
      })
        .select("stockQuantity purchasePrice defaultSalePrice")
        .lean()
    : [];
  const stockCostValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0,
  );
  const stockSaleValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
    0,
  );
  const stockQty = variants.reduce((s, v) => s + (v.stockQuantity || 0), 0);

  const soldRevenue = itemAgg?.soldRevenue || 0;
  const soldCost = itemAgg?.soldCost || 0;

  return {
    totalSales: agg?.totalSales || 0,
    count: agg?.count || 0,
    soldQty: itemAgg?.soldQty || 0,
    soldRevenue,
    soldCost,
    soldProfit: soldRevenue - soldCost,
    stockQty,
    stockCostValue,
    stockSaleValue,
  };
}

export async function deleteSale(shopId, userId, saleId) {
  const sale = await Sale.findOne({ _id: saleId, shopId });
  if (!sale) throw new Error("Sale not found");
  const items = await SaleItem.find({ saleId, shopId });

  for (const item of items) {
    const v = await ProductVariant.findOne({
      _id: item.productVariantId,
      shopId,
    });
    if (v) {
      const layers = addToCostLayers(
        ensureCostLayers(v),
        item.quantity,
        normalizeUnitCost(item.purchaseUnitPrice ?? v.purchasePrice),
      );
      applyLayersToVariant(v, layers);
      await v.save();
    }
    await StockMovement.create({
      shopId,
      productVariantId: item.productVariantId,
      movementType: "RETURN",
      quantity: item.quantity,
      note: `Deleted sale ${sale.invoiceNo}`,
      createdByUserId: userId,
    });
  }

  await SalePayment.deleteMany({ saleId, shopId });
  await SaleItem.deleteMany({ saleId, shopId });
  await Sale.deleteOne({ _id: saleId, shopId });
  return { ok: true };
}

export async function addSalePayment(shopId, userId, data) {
  const sale = await Sale.findOne({ _id: data.id, shopId });
  if (!sale) throw new Error("Sale not found");
  if (sale.paymentStatus === "PAID") {
    throw new Error("Sale is already fully paid");
  }

  const amount = Number(data.amount);
  if (!(amount > 0)) throw new Error("Amount must be greater than 0");

  const currentPaid = Number(sale.amountPaid || 0);
  const balance = Math.max(0, Number(sale.total) - currentPaid);
  if (amount > balance + 0.0001) {
    throw new Error(`Amount cannot exceed remaining balance ${balance}`);
  }

  const payment = await SalePayment.create({
    shopId,
    saleId: sale._id,
    amount,
    paymentMethod: data.paymentMethod,
    note: data.note || "",
    createdByUserId: userId,
  });

  const nextPaid = currentPaid + amount;
  sale.amountPaid = nextPaid;
  sale.paymentStatus = paymentStatusFor(sale.total, nextPaid);
  if (sale.paymentStatus === "PAID") {
    sale.paidAt = new Date();
  }
  await sale.save();

  return {
    sale,
    payment,
    balance: Math.max(0, Number(sale.total) - nextPaid),
  };
}
