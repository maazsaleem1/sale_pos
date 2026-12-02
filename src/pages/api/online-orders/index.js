import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { updateOnlineOrderStatusSchema } from "@/schemas";
import {
  listOnlineOrders,
  getOnlineOrder,
  updateOnlineOrderStatus,
  resendOnlineOrderEmail,
  getNextOrderStatus,
} from "@/services/online-order.service";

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

  try {
    if (req.method === "GET") {
      if (req.query.id) {
        const order = await getOnlineOrder(shopId, req.query.id);
        if (!order) return jsonError(res, 404, "Order not found");
        return res.json({ order });
      }
      const orders = await listOnlineOrders(shopId, {
        status: req.query.status,
        q: req.query.q,
      });
      return res.json({ orders, count: orders.length });
    }

    if (req.method === "PATCH") {
      const body = parseBody(req);
      if (body.action === "resendEmail") {
        const id = body.id || req.query.id;
        if (!id) return jsonError(res, 400, "Order id required");
        const result = await resendOnlineOrderEmail(shopId, id);
        return res.json({
          ok: true,
          email: result.email,
          order: result.order
            ? {
                ...result.order,
                id: String(result.order._id),
                nextStatus: getNextOrderStatus(result.order.status),
              }
            : undefined,
        });
      }

      const parsed = updateOnlineOrderStatusSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(
          res,
          400,
          parsed.error.issues[0]?.message || "Invalid",
        );
      }
      const result = await updateOnlineOrderStatus(shopId, userId, parsed.data);
      return res.json(result);
    }

    return jsonError(res, 405, "Method not allowed");
  } catch (err) {
    console.error("[online-orders]", err);
    return jsonError(res, 400, err.message || "Failed");
  }
}
