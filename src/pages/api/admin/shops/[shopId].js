import { connectDB } from "@/lib/db";
import { requireSuperAdmin, jsonError, parseBody } from "@/lib/permissions";
import { updateShopSchema } from "@/schemas";
import { updateShop, setShopAccess } from "@/services/shop.service";
import Shop from "@/models/Shop";
import User from "@/models/User";
import Sale from "@/models/Sale";
import ShopPayment from "@/models/ShopPayment";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireSuperAdmin(req, res);
  if (auth.error) return jsonError(res, auth.error.status, auth.error.message);

  const { shopId } = req.query;

  if (req.method === "GET") {
    const shop = await Shop.findById(shopId).lean();
    if (!shop) return jsonError(res, 404, "Shop not found");
    const owner = await User.findById(shop.ownerUserId)
      .select("name phone status")
      .lean();
    const payments = await ShopPayment.find({ shopId })
      .sort({ paymentDate: -1 })
      .lean();
    const salesAgg = await Sale.aggregate([
      { $match: { shopId: shop._id } },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
    ]);
    return res.json({
      shop,
      owner,
      payments,
      salesSummary: salesAgg[0] || { totalSales: 0, count: 0 },
    });
  }

  if (req.method === "PATCH") {
    const body = parseBody(req);
    if (body.accessOnly) {
      try {
        const shop = await setShopAccess(shopId, body.accessStatus, {
          accessStartDate: body.accessStartDate,
          accessEndDate: body.accessEndDate,
        });
        return res.json({ shop });
      } catch (err) {
        return jsonError(res, 400, err.message);
      }
    }
    const parsed = updateShopSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const shop = await updateShop(shopId, parsed.data);
      return res.json({ shop });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
