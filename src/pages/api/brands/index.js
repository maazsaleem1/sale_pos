import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { brandSchema } from "@/schemas";
import Brand from "@/models/Brand";
import Product from "@/models/Product";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;
  const shopOid = new mongoose.Types.ObjectId(String(shopId));

  if (req.method === "GET") {
    const brands = await Brand.find({ shopId }).sort({ name: 1 }).lean();
    const counts = await Product.aggregate([
      { $match: { shopId: shopOid, brandId: { $ne: null } } },
      { $group: { _id: "$brandId", productCount: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(
      counts.map((c) => [String(c._id), c.productCount])
    );
    return res.json({
      brands: brands.map((b) => ({
        ...b,
        productCount: countMap[String(b._id)] || 0,
      })),
    });
  }

  if (req.method === "POST") {
    const parsed = brandSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const brand = await Brand.create({
        shopId,
        name: parsed.data.name.trim(),
      });
      return res.status(201).json({ brand });
    } catch (err) {
      if (err.code === 11000) return jsonError(res, 400, "Brand already exists");
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "PATCH") {
    const body = parseBody(req);
    const id = body.id || req.query.id;
    if (!id) return jsonError(res, 400, "Brand id required");
    const parsed = brandSchema.safeParse({ name: body.name });
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const brand = await Brand.findOneAndUpdate(
        { _id: id, shopId },
        { name: parsed.data.name.trim() },
        { new: true }
      );
      if (!brand) return jsonError(res, 404, "Brand not found");
      return res.json({ brand });
    } catch (err) {
      if (err.code === 11000) return jsonError(res, 400, "Brand already exists");
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const body = parseBody(req) || {};
    const id = body.id || req.query.id;
    if (!id) return jsonError(res, 400, "Brand id required");

    const inUse = await Product.countDocuments({ shopId, brandId: id });
    if (inUse > 0) {
      return jsonError(
        res,
        400,
        `Cannot delete: ${inUse} product(s) still use this brand`
      );
    }

    const result = await Brand.deleteOne({ _id: id, shopId });
    if (!result.deletedCount) return jsonError(res, 404, "Brand not found");
    return res.json({ ok: true });
  }

  return jsonError(res, 405, "Method not allowed");
}
