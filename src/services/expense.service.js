import Expense from "@/models/Expense";

function parseDay(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) {
    throw new Error("Invalid date");
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
  return { start, end, day: dateStr };
}

function assertRange(from, to) {
  if (!from || !to) throw new Error("from and to dates are required");
  parseDay(from);
  parseDay(to);
  if (from > to) throw new Error("From date must be before to date");
  return { from, to };
}

export async function listExpensesByDate(shopId, dateStr) {
  const { start, end, day } = parseDay(dateStr);
  const expenses = await Expense.find({
    shopId,
    $or: [
      { expenseDay: day },
      {
        expenseDay: { $exists: false },
        expenseDate: { $gte: start, $lte: end },
      },
    ],
  })
    .sort({ createdAt: -1 })
    .lean();
  const dayTotal = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  return { expenses, dayTotal, total: dayTotal, date: day, from: day, to: day };
}

export async function listExpensesByRange(shopId, fromStr, toStr) {
  const { from, to } = assertRange(fromStr, toStr);
  const expenses = await Expense.find({
    shopId,
    expenseDay: { $gte: from, $lte: to },
  })
    .sort({ expenseDay: -1, createdAt: -1 })
    .lean();
  const total = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  const byDayMap = {};
  for (const e of expenses) {
    const day = e.expenseDay;
    if (!byDayMap[day]) byDayMap[day] = { day, total: 0, count: 0 };
    byDayMap[day].total += e.amount || 0;
    byDayMap[day].count += 1;
  }
  const byDay = Object.values(byDayMap).sort((a, b) =>
    a.day < b.day ? 1 : -1
  );

  return { expenses, total, from, to, byDay };
}

export async function listExpensesByMonth(shopId, year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!y || m < 1 || m > 12) throw new Error("Invalid year or month");
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const to = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const data = await listExpensesByRange(shopId, from, to);
  return { ...data, year: y, month: m };
}

export async function createExpense(shopId, userId, data) {
  const { start, day } = parseDay(data.expenseDate);
  return Expense.create({
    shopId,
    expenseDate: start,
    expenseDay: day,
    category: data.category,
    title: data.title,
    amount: data.amount,
    note: data.note || "",
    createdByUserId: userId,
  });
}

export async function updateExpense(shopId, id, data) {
  const update = {};
  if (data.category != null) update.category = data.category;
  if (data.title != null) update.title = data.title;
  if (data.amount != null) update.amount = data.amount;
  if (data.note != null) update.note = data.note;
  if (data.expenseDate != null) {
    const { start, day } = parseDay(data.expenseDate);
    update.expenseDate = start;
    update.expenseDay = day;
  }
  const expense = await Expense.findOneAndUpdate(
    { _id: id, shopId },
    { $set: update },
    { new: true }
  );
  if (!expense) throw new Error("Expense not found");
  return expense;
}

export async function deleteExpense(shopId, id) {
  const result = await Expense.deleteOne({ _id: id, shopId });
  if (!result.deletedCount) throw new Error("Expense not found");
  return { ok: true };
}
