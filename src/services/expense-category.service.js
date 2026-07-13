import ExpenseCategory from "@/models/ExpenseCategory";

const DEFAULT_CATEGORIES = ["Salary", "Tea", "Rent", "Other"];

export async function listExpenseCategories(shopId) {
  let categories = await ExpenseCategory.find({ shopId }).sort({ name: 1 }).lean();
  if (!categories.length) {
    await ExpenseCategory.insertMany(
      DEFAULT_CATEGORIES.map((name) => ({ shopId, name }))
    );
    categories = await ExpenseCategory.find({ shopId }).sort({ name: 1 }).lean();
  }
  return categories;
}

export async function createExpenseCategory(shopId, name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Category name is required");
  try {
    return await ExpenseCategory.create({ shopId, name: trimmed });
  } catch (err) {
    if (err.code === 11000) throw new Error("Category already exists");
    throw err;
  }
}

export async function deleteExpenseCategory(shopId, id) {
  const result = await ExpenseCategory.deleteOne({ _id: id, shopId });
  if (!result.deletedCount) throw new Error("Category not found");
  return { ok: true };
}
