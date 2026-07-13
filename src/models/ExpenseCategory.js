import mongoose from "mongoose";

const ExpenseCategorySchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

ExpenseCategorySchema.index({ shopId: 1, name: 1 }, { unique: true });

export default mongoose.models.ExpenseCategory ||
  mongoose.model("ExpenseCategory", ExpenseCategorySchema);
