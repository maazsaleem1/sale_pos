import mongoose from "mongoose";

const PurchasePaymentSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },
    purchaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Purchase",
      required: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"],
      required: true,
    },
    note: { type: String, trim: true, default: "" },
    createdByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

PurchasePaymentSchema.index({ shopId: 1, supplierId: 1, createdAt: -1 });
PurchasePaymentSchema.index({ shopId: 1, purchaseId: 1 });

export default mongoose.models.PurchasePayment ||
  mongoose.model("PurchasePayment", PurchasePaymentSchema);
