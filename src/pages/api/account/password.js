import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { changePasswordSchema } from "@/schemas";
import User from "@/models/User";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return jsonError(res, 405, "Method not allowed");
  }

  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }

  const parsed = changePasswordSchema.safeParse(parseBody(req) || {});
  if (!parsed.success) {
    return jsonError(
      res,
      400,
      parsed.error.issues[0]?.message || "Invalid input",
    );
  }

  const userId = auth.session.user.id;
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { passwordHash } },
    { new: true },
  ).select("_id");

  if (!updated) {
    return jsonError(res, 404, "User not found");
  }

  return res.json({ ok: true });
}
