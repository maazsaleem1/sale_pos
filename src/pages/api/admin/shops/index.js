import { connectDB } from "@/lib/db";
import {
  requireSuperAdmin,
  jsonError,
  parseBody,
} from "@/lib/permissions";
import { createShopSchema, updateShopSchema } from "@/schemas";
import {
  createShopWithOwner,
  updateShop,
  getAdminDashboardStats,
} from "@/services/shop.service";
import Shop from "@/models/Shop";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireSuperAdmin(req, res);
  if (auth.error) return jsonError(res, auth.error.status, auth.error.message);

  if (req.method === "GET") {
    const shops = await Shop.find().sort({ createdAt: -1 }).lean();
    return res.json({ shops });
  }

  if (req.method === "POST") {
    const parsed = createShopSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const result = await createShopWithOwner(
        parsed.data,
        auth.session.user.id
      );
      return res.status(201).json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
