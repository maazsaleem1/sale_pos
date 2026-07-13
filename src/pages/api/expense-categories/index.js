import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { expenseCategorySchema } from "@/schemas";
import {
  listExpenseCategories,
  createExpenseCategory,
  deleteExpenseCategory,
} from "@/services/expense-category.service";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;

  if (req.method === "GET") {
    const categories = await listExpenseCategories(shopId);
    return res.json({ categories });
  }

  if (req.method === "POST") {
    const parsed = expenseCategorySchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const category = await createExpenseCategory(shopId, parsed.data.name);
      return res.status(201).json({ category });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const id = req.query.id || parseBody(req)?.id;
    if (!id) return jsonError(res, 400, "Category id required");
    try {
      await deleteExpenseCategory(shopId, id);
      return res.json({ ok: true });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
