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

  const [todayAgg] = await Sale.aggregate([
    { $match: { shopId: oid, createdAt: { $gte: todayStart } } },
    { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
  ]);
  const [monthAgg] = await Sale.aggregate([
    { $match: { shopId: oid, createdAt: { $gte: monthStart } } },
    { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
  ]);

  const [creditAgg] = await Sale.aggregate([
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
          $sum: { $subtract: ["$total", { $ifNull: ["$amountPaid", 0] }] },
        },
        count: { $sum: 1 },
      },
    },
  ]);

  const totalProducts = await Product.countDocuments({ shopId, isActive: true });
  const variants = await ProductVariant.find({ shopId, isActive: true })
    .select("stockQuantity purchasePrice")
    .lean();
  const stockQty = variants.reduce((s, v) => s + (v.stockQuantity || 0), 0);
  const stockCostValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0
  );

  const lowStock = await ProductVariant.find({
    shopId,
    isActive: true,
    stockQuantity: { $lte: 5 },
  })
    .populate("productId", "productName articleNo")
    .limit(8)
    .lean();

  const recentInvoices = await Sale.find({ shopId })
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();

  const topProducts = await SaleItem.aggregate([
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
  ]);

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
