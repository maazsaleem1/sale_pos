import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { brandSchema } from "@/schemas";
import Brand from "@/models/Brand";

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
    const brands = await Brand.find({ shopId }).sort({ name: 1 }).lean();
    return res.json({ brands });
  }

  if (req.method === "POST") {
    const parsed = brandSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const brand = await Brand.create({ shopId, name: parsed.data.name.trim() });
      return res.status(201).json({ brand });
    } catch (err) {
      if (err.code === 11000) return jsonError(res, 400, "Brand already exists");
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const { id } = parseBody(req);
    await Brand.deleteOne({ _id: id, shopId });
    return res.json({ ok: true });
  }

  return jsonError(res, 405, "Method not allowed");
}
