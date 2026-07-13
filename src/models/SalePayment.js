import mongoose from "mongoose";

const SalePaymentSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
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
  { timestamps: { createdAt: true, updatedAt: false } }
);

SalePaymentSchema.index({ shopId: 1, saleId: 1 });

export default mongoose.models.SalePayment ||
  mongoose.model("SalePayment", SalePaymentSchema);
