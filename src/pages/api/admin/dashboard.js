import { connectDB } from "@/lib/db";
import { requireSuperAdmin, jsonError } from "@/lib/permissions";
import { getAdminDashboardStats } from "@/services/shop.service";

export default async function handler(req, res) {
  if (req.method !== "GET") return jsonError(res, 405, "Method not allowed");
  await connectDB();
  const auth = await requireSuperAdmin(req, res);
  if (auth.error) return jsonError(res, auth.error.status, auth.error.message);
  const stats = await getAdminDashboardStats();
  return res.json(stats);
}
