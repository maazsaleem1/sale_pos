import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError } from "@/lib/permissions";
import { getMonthClosing } from "@/services/month-closing.service";

export default async function handler(req, res) {
  if (req.method !== "GET") return jsonError(res, 405, "Method not allowed");
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }

  const now = new Date();
  const year = Number(req.query.year || now.getFullYear());
  const month = Number(req.query.month || now.getMonth() + 1);
  if (!year || month < 1 || month > 12) {
    return jsonError(res, 400, "Invalid year or month");
  }

  try {
    const data = await getMonthClosing(auth.session.user.shopId, year, month);
    return res.json(data);
  } catch (err) {
    return jsonError(res, 400, err.message);
  }
}
