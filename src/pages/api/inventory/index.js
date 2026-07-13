import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { stockInSchema } from "@/schemas";
import {
  stockIn,
  listLowStock,
  listInventoryProducts,
  getProductById,
} from "@/services/product.service";
import StockMovement from "@/models/StockMovement";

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
    if (req.query.lowStock === "1") {
      const items = await listLowStock(
        shopId,
        Number(req.query.threshold || 5)
      );
      return res.json({ items });
    }
    if (req.query.productId) {
      const data = await getProductById(shopId, req.query.productId);
      if (!data) return jsonError(res, 404, "Product not found");
      return res.json(data);
    }
    const products = await listInventoryProducts(shopId);
    const movements = await StockMovement.find({ shopId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const variants = products.flatMap((p) =>
      (p.variants || []).map((v) => ({
        ...v,
        productId: {
          _id: p._id,
          productName: p.productName,
          articleNo: p.articleNo,
        },
        stockCostValue:
          (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
      }))
    );
    const totals = products.reduce(
      (acc, p) => {
        acc.stockQty += p.totalStock || 0;
        acc.stockCostValue += p.stockCostValue || 0;
        acc.stockSaleValue += p.stockSaleValue || 0;
        return acc;
      },
      { stockQty: 0, stockCostValue: 0, stockSaleValue: 0 }
    );
    return res.json({ products, movements, variants, totals });
  }

  if (req.method === "POST") {
    const parsed = stockInSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const variant = await stockIn(
        shopId,
        auth.session.user.id,
        parsed.data
      );
      return res.json({ variant });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
