import { connectDB } from "@/lib/db";
import { jsonError, parseBody } from "@/lib/permissions";
import { applyPublicCors, handlePublicOptions } from "@/lib/public-api";
import { createOnlineOrderSchema } from "@/schemas";
import {
  createOnlineOrder,
  enrichOrderItemsFromProducts,
} from "@/services/online-order.service";

export default async function handler(req, res) {
  if (handlePublicOptions(req, res)) return;
  applyPublicCors(req, res);

  if (req.method !== "POST") {
    return jsonError(res, 405, "Method not allowed");
  }

  try {
    await connectDB();
    const body = parseBody(req);
    const parsed = createOnlineOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }

    const items = await enrichOrderItemsFromProducts(
      parsed.data.shopId,
      parsed.data.items,
    );
    const result = await createOnlineOrder({ ...parsed.data, items });
    return res.status(201).json(result);
  } catch (err) {
    console.error("[public/orders]", err);
    return jsonError(res, 400, err.message || "Failed to create order");
  }
}
