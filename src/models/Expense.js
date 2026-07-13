import mongoose from "mongoose";

const ExpenseSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    expenseDate: { type: Date, required: true },
    /** Calendar day YYYY-MM-DD — used for day-only listing */
    expenseDay: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, default: "" },
    createdByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

ExpenseSchema.index({ shopId: 1, expenseDay: 1 });
ExpenseSchema.index({ shopId: 1, expenseDate: -1 });

// Next.js hot-reload can keep an old compiled model (with category enum).
if (mongoose.models.Expense) {
  delete mongoose.models.Expense;
}

export default mongoose.model("Expense", ExpenseSchema);
