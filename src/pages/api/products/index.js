import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import {
  productSchema,
  updateProductSchema,
} from "@/schemas";
import {
  createProduct,
  searchVariants,
  getProductById,
  updateProduct,
  deleteProduct,
} from "@/services/product.service";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import SaleItem from "@/models/SaleItem";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;
  const userId = auth.session.user.id;

  if (req.method === "GET") {
    if (req.query.id) {
      const data = await getProductById(shopId, req.query.id);
      if (!data) return jsonError(res, 404, "Product not found");
      return res.json(data);
    }
    if (req.query.search === "1") {
      const variants = await searchVariants(shopId, {
        q: req.query.q,
        brandId: req.query.brandId,
        color: req.query.color,
        size: req.query.size,
        barcode: req.query.barcode,
      });
      return res.json({ variants });
    }

    const lite = req.query.lite === "1";

    let productQuery = Product.find({ shopId })
      .select(
        lite
          ? "productName articleNo brandId defaultSalePrice defaultPurchasePrice hasColor hasSize isActive"
          : "productName articleNo brandId categoryId defaultSalePrice defaultPurchasePrice hasColor hasSize isActive createdAt"
      )
      .populate("brandId", "name")
      .sort({ createdAt: -1 });
    if (!lite) productQuery = productQuery.populate("categoryId", "name");
    const products = await productQuery.lean();
    const ids = products.map((p) => p._id);
    const variants = ids.length
      ? await ProductVariant.find({
          shopId,
          productId: { $in: ids },
        })
          .select(
            lite
              ? "productId color size stockQuantity defaultSalePrice purchasePrice isActive"
              : "productId color size stockQuantity defaultSalePrice purchasePrice isActive"
          )
          .lean()
      : [];
    const byProduct = {};
    for (const v of variants) {
      const key = String(v.productId);
      if (!byProduct[key]) byProduct[key] = [];
      byProduct[key].push(v);
    }

    // POS / lightweight callers — skip heavy sale aggregations
    if (lite) {
      return res.json({
        products: products.map((p) => ({
          ...p,
          variants: byProduct[String(p._id)] || [],
        })),
      });
    }

    const shopOid = new mongoose.Types.ObjectId(String(shopId));
    const saleStats = ids.length
      ? await SaleItem.aggregate([
          { $match: { shopId: shopOid, productId: { $in: ids } } },
          {
            $lookup: {
              from: "sales",
              localField: "saleId",
              foreignField: "_id",
              as: "sale",
              pipeline: [
                {
                  $project: {
                    total: 1,
                    amountPaid: 1,
                    paymentStatus: 1,
                  },
                },
              ],
            },
          },
          { $unwind: { path: "$sale", preserveNullAndEmptyArrays: true } },
          {
            $group: {
              _id: "$productId",
              soldQty: { $sum: "$quantity" },
              soldRevenue: { $sum: "$lineTotal" },
              soldCost: {
                $sum: {
                  $multiply: [
                    "$quantity",
                    { $ifNull: ["$purchaseUnitPrice", 0] },
                  ],
                },
              },
              collected: {
                $sum: {
                  $cond: [
                    { $eq: ["$sale.paymentStatus", "PAID"] },
                    "$lineTotal",
                    {
                      $cond: [
                        {
                          $or: [
                            { $eq: [{ $ifNull: ["$sale.total", 0] }, 0] },
                            { $eq: [{ $ifNull: ["$sale.amountPaid", 0] }, 0] },
                          ],
                        },
                        0,
                        {
                          $multiply: [
                            "$lineTotal",
                            {
                              $min: [
                                1,
                                {
                                  $divide: [
                                    { $ifNull: ["$sale.amountPaid", 0] },
                                    { $ifNull: ["$sale.total", 1] },
                                  ],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
          },
        ])
      : [];
    const saleMap = Object.fromEntries(
      saleStats.map((s) => [String(s._id), s])
    );

    return res.json({
      products: products.map((p) => {
        const vs = byProduct[String(p._id)] || [];
        const stockLeft = vs.reduce((s, v) => s + (v.stockQuantity || 0), 0);
        const remainingCostValue = vs.reduce(
          (s, v) =>
            s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
          0
        );
        const unitCost =
          vs.length > 0
            ? vs.reduce((s, v) => s + Number(v.purchasePrice || 0), 0) /
              vs.length
            : Number(p.defaultPurchasePrice || 0);

        const sale = saleMap[String(p._id)];
        const soldQty = sale?.soldQty || 0;
        const soldRevenue = Math.round((sale?.soldRevenue || 0) * 100) / 100;
        let soldCost = sale?.soldCost || 0;
        if (soldQty > 0 && soldCost <= 0 && unitCost > 0) {
          soldCost = soldQty * unitCost;
        }
        const collected = Math.round((sale?.collected || 0) * 100) / 100;
        const due = Math.max(
          0,
          Math.round((soldRevenue - collected) * 100) / 100
        );
        const receivedQty = stockLeft + soldQty;
        const actualCost =
          Math.round((soldCost + remainingCostValue) * 100) / 100;
        const onHandValue = Math.round(remainingCostValue * 100) / 100;
        const capitalLeft = Math.round((actualCost - collected) * 100) / 100;
        const profitOnSold = Math.round((soldRevenue - soldCost) * 100) / 100;
        const capitalRecovered = actualCost > 0 && collected >= actualCost;

        let collectionStatus = "NONE";
        if (soldQty > 0) {
          if (due <= 0.01) collectionStatus = "PAID";
          else if (collected > 0) collectionStatus = "PARTIAL";
          else collectionStatus = "UNPAID";
        }

        return {
          ...p,
          variants: vs,
          stats: {
            soldQty,
            stockLeft,
            receivedQty,
            unitCost: Math.round(unitCost * 100) / 100,
            salePrice: Number(p.defaultSalePrice || 0),
            onHandValue,
            actualCost,
            collected,
            due,
            soldRevenue,
            soldCost,
            profitOnSold,
            capitalLeft,
            capitalRecovered,
            collectionStatus,
          },
        };
      }),
    });
  }

  if (req.method === "POST") {
    const parsed = productSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const result = await createProduct(shopId, parsed.data);
      return res.status(201).json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "PATCH") {
    const parsed = updateProductSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const result = await updateProduct(shopId, userId, parsed.data);
      return res.json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    if (!id) return jsonError(res, 400, "Product id required");
    try {
      await deleteProduct(shopId, id);
      return res.json({ ok: true });
    } catch (err) {
      const status = err.message.includes("Cannot delete") ? 409 : 400;
      return jsonError(res, status, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
