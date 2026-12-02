import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/permissions";
import { applyPublicCors, handlePublicOptions } from "@/lib/public-api";
import {
  resolvePublicShop,
  listPublicProductTypes,
} from "@/services/public-catalog.service";

export default async function handler(req, res) {
  if (handlePublicOptions(req, res)) return;
  applyPublicCors(req, res);

  if (req.method !== "GET") {
    return jsonError(res, 405, "Method not allowed");
  }

  await connectDB();
  const shopId = req.query.shopId;
  const resolved = await resolvePublicShop(shopId);
  if (resolved.error) {
    return jsonError(res, resolved.error.status, resolved.error.message);
  }

  const productTypes = await listPublicProductTypes(shopId);
  return res.json({
    shop: resolved.shop,
    count: productTypes.length,
    productTypes,
  });
}
