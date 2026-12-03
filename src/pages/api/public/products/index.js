import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/permissions";
import { applyPublicCors, handlePublicOptions } from "@/lib/public-api";
import {
  resolvePublicShop,
  listPublicProducts,
  getPublicProduct,
} from "@/services/public-catalog.service";

export default async function handler(req, res) {
  if (handlePublicOptions(req, res)) return;
  applyPublicCors(req, res);

  if (req.method !== "GET") {
    return jsonError(res, 405, "Method not allowed");
  }

  try {
    await connectDB();
    const shopId = req.query.shopId;
    const resolved = await resolvePublicShop(shopId);
    if (resolved.error) {
      return jsonError(res, resolved.error.status, resolved.error.message);
    }

    if (req.query.id) {
      const product = await getPublicProduct(shopId, req.query.id);
      if (!product) return jsonError(res, 404, "Product not found");
      return res.json({ shop: resolved.shop, product });
    }

    const products = await listPublicProducts(shopId, {
      categoryId: req.query.categoryId,
      productType: req.query.productType,
      websiteCategoryId: req.query.websiteCategoryId,
      categorySlug: req.query.categorySlug,
      newArrival: req.query.newArrival,
      q: req.query.q,
      limit: req.query.limit,
    });

    return res.json({
      shop: resolved.shop,
      count: products.length,
      products,
    });
  } catch (err) {
    console.error("[public/products]", err);
    return jsonError(res, 500, err.message || "Failed to load products");
  }
}
