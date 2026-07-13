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

    const products = await Product.find({ shopId })
      .populate("brandId", "name")
      .populate("categoryId", "name")
      .sort({ createdAt: -1 })
      .lean();
    const ids = products.map((p) => p._id);
    const variants = await ProductVariant.find({
      shopId,
      productId: { $in: ids },
    }).lean();
    const byProduct = {};
    for (const v of variants) {
      const key = String(v.productId);
      if (!byProduct[key]) byProduct[key] = [];
      byProduct[key].push(v);
    }
    return res.json({
      products: products.map((p) => ({
        ...p,
        variants: byProduct[String(p._id)] || [],
      })),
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
