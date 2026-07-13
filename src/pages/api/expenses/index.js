import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { expenseSchema, updateExpenseSchema } from "@/schemas";
import {
  listExpensesByDate,
  createExpense,
  updateExpense,
  deleteExpense,
} from "@/services/expense.service";

function todayYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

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

  if (req.method === "GET") {
    const date = req.query.date || todayYmd();
    try {
      const data = await listExpensesByDate(shopId, date);
      return res.json(data);
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "POST") {
    const parsed = expenseSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const expense = await createExpense(shopId, userId, parsed.data);
      return res.status(201).json({ expense });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "PATCH") {
    const parsed = updateExpenseSchema.safeParse(parseBody(req));
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const expense = await updateExpense(shopId, parsed.data.id, parsed.data);
      return res.json({ expense });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    if (!id) return jsonError(res, 400, "Expense id required");
    try {
      await deleteExpense(shopId, id);
      return res.json({ ok: true });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
