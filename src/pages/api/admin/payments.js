import { connectDB } from "@/lib/db";
import { requireSuperAdmin, jsonError, parseBody } from "@/lib/permissions";
import { paymentSchema } from "@/schemas";
import { recordPayment } from "@/services/shop.service";
import ShopPayment from "@/models/ShopPayment";
import Shop from "@/models/Shop";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireSuperAdmin(req, res);
  if (auth.error) return jsonError(res, auth.error.status, auth.error.message);

  if (req.method === "GET") {
    const payments = await ShopPayment.find()
      .sort({ paymentDate: -1 })
      .limit(100)
      .lean();
    const shopIds = [...new Set(payments.map((p) => String(p.shopId)))];
    const shops = await Shop.find({ _id: { $in: shopIds } })
      .select("shopName")
      .lean();
    const shopMap = Object.fromEntries(
      shops.map((s) => [String(s._id), s.shopName])
    );
    return res.json({
      payments: payments.map((p) => ({
        ...p,
        shopName: shopMap[String(p.shopId)] || "-",
      })),
    });
  }

  if (req.method === "POST") {
    const parsed = paymentSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const result = await recordPayment(parsed.data, auth.session.user.id);
      return res.status(201).json(result);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
