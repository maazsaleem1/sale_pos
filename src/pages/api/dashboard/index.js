import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError } from "@/lib/permissions";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Sale from "@/models/Sale";
import SaleItem from "@/models/SaleItem";
import mongoose from "mongoose";

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export default async function handler(req, res) {
  if (req.method !== "GET") return jsonError(res, 405, "Method not allowed");
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;
  const oid = new mongoose.Types.ObjectId(shopId);

  const todayStart = startOfDay();
  const monthStart = startOfMonth();

  const [
    [todayAgg],
    [monthAgg],
    [creditAgg],
    activeProducts,
    recentInvoices,
    topProducts,
  ] = await Promise.all([
    Sale.aggregate([
      { $match: { shopId: oid, createdAt: { $gte: todayStart } } },
      { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { shopId: oid, createdAt: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      {
        $match: {
          shopId: oid,
          paymentStatus: { $in: ["UNPAID", "PARTIAL"] },
        },
      },
      {
        $group: {
          _id: null,
          outstanding: {
            $sum: {
              $subtract: ["$total", { $ifNull: ["$amountPaid", 0] }],
            },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Product.find({ shopId, isActive: true }).select("_id").lean(),
    Sale.find({ shopId }).sort({ createdAt: -1 }).limit(8).lean(),
    SaleItem.aggregate([
      { $match: { shopId: oid, createdAt: { $gte: monthStart } } },
      {
        $group: {
          _id: "$productId",
          name: { $first: "$productSnapshot.productName" },
          qty: { $sum: "$quantity" },
          revenue: { $sum: "$lineTotal" },
        },
      },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const activeProductIds = activeProducts.map((p) => p._id);
  const totalProducts = activeProductIds.length;

  // Stock + low-stock in parallel (only for existing active products)
  const [variants, lowStock] = activeProductIds.length
    ? await Promise.all([
        ProductVariant.find({
          shopId,
          isActive: true,
          productId: { $in: activeProductIds },
        })
          .select("stockQuantity purchasePrice")
          .lean(),
        ProductVariant.find({
          shopId,
          isActive: true,
          productId: { $in: activeProductIds },
          stockQuantity: { $lte: 5 },
        })
          .populate("productId", "productName articleNo")
          .limit(8)
          .lean(),
      ])
    : [[], []];

  const stockQty = variants.reduce((s, v) => s + (v.stockQuantity || 0), 0);
  const stockCostValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0
  );

  return res.json({
    todaySales: todayAgg?.total || 0,
    todayCount: todayAgg?.count || 0,
    monthSales: monthAgg?.total || 0,
    monthCount: monthAgg?.count || 0,
    creditOutstanding: creditAgg?.outstanding || 0,
    creditCount: creditAgg?.count || 0,
    totalProducts,
    stockQty,
    stockCostValue,
    lowStock,
    recentInvoices,
    topProducts,
  });
}
