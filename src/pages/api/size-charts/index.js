import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import {
  listSizeCharts,
  getSizeChart,
  createSizeChart,
  updateSizeChart,
  deleteSizeChart,
} from "@/services/size-chart.service";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;

  try {
    if (req.method === "GET") {
      if (req.query.id) {
        const chart = await getSizeChart(shopId, req.query.id);
        if (!chart) return jsonError(res, 404, "Size chart not found");
        return res.json({ chart });
      }
      const charts = await listSizeCharts(shopId);
      return res.json({ charts, count: charts.length });
    }

    if (req.method === "POST") {
      const chart = await createSizeChart(shopId, parseBody(req));
      return res.status(201).json({ chart });
    }

    if (req.method === "PATCH") {
      const body = parseBody(req);
      const id = body.id || req.query.id;
      if (!id) return jsonError(res, 400, "Size chart id required");
      const chart = await updateSizeChart(shopId, { ...body, id });
      return res.json({ chart });
    }

    if (req.method === "DELETE") {
      const body = parseBody(req) || {};
      const id = body.id || req.query.id;
      if (!id) return jsonError(res, 400, "Size chart id required");
      await deleteSizeChart(shopId, id);
      return res.json({ ok: true });
    }

    return jsonError(res, 405, "Method not allowed");
  } catch (err) {
    console.error("[size-charts]", err);
    return jsonError(res, 400, err.message || "Failed");
  }
}
