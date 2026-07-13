import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { createSaleSchema, addSalePaymentSchema } from "@/schemas";
import {
  createSale,
  getSaleById,
  listSales,
  salesSummary,
  deleteSale,
  addSalePayment,
} from "@/services/sale.service";
import SaleItem from "@/models/SaleItem";
import mongoose from "mongoose";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;

  if (req.method === "GET") {
    if (req.query.id) {
      const data = await getSaleById(shopId, req.query.id);
      if (!data) return jsonError(res, 404, "Sale not found");
      return res.json(data);
    }
    if (req.query.summary === "1") {
      const summary = await salesSummary(shopId, {
        from: req.query.from,
        to: req.query.to,
      });
      return res.json(summary);
    }
    if (req.query.productWise === "1") {
      const match = { shopId: new mongoose.Types.ObjectId(shopId) };
      if (req.query.from || req.query.to) {
        match.createdAt = {};
        if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
        if (req.query.to) match.createdAt.$lte = new Date(req.query.to);
      }
      const rows = await SaleItem.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$productId",
            productName: { $first: "$productSnapshot.productName" },
            articleNo: { $first: "$productSnapshot.articleNo" },
            qty: { $sum: "$quantity" },
            revenue: { $sum: "$lineTotal" },
            cost: {
              $sum: {
                $multiply: [
                  "$quantity",
                  { $ifNull: ["$purchaseUnitPrice", 0] },
                ],
              },
            },
          },
        },
        {
          $addFields: {
            profit: { $subtract: ["$revenue", "$cost"] },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 50 },
      ]);
      return res.json({ rows });
    }
    const sales = await listSales(shopId, {
      from: req.query.from,
      to: req.query.to,
      limit: Number(req.query.limit || 100),
      customerName: req.query.customerName,
      customerPhone: req.query.customerPhone,
      paymentFilter: req.query.paymentFilter,
    });
    return res.json({ sales });
  }

  if (req.method === "POST") {
    const parsed = createSaleSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    if (
      parsed.data.paymentMethod === "CREDIT" &&
      !String(parsed.data.customerName || "").trim()
    ) {
      return jsonError(res, 400, "Customer name is required for credit sale");
    }
    if (
      parsed.data.paymentMethod === "CREDIT" &&
      !String(parsed.data.customerPhone || "").trim()
    ) {
      return jsonError(res, 400, "Customer phone is required for credit sale");
    }
    try {
      const result = await createSale(
        shopId,
        auth.session.user.id,
        parsed.data
      );
      return res.status(201).json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "PATCH") {
    const parsed = addSalePaymentSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const result = await addSalePayment(
        shopId,
        auth.session.user.id,
        parsed.data
      );
      return res.json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    if (!id) return jsonError(res, 400, "Sale id required");
    try {
      await deleteSale(shopId, auth.session.user.id, id);
      return res.json({ ok: true });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
