import mongoose from "mongoose";

const ShopPaymentSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    amount: { type: Number, required: true },
    paymentMonth: { type: String, required: true, trim: true },
    paymentDate: { type: Date, required: true },
    paymentMethod: {
      type: String,
      enum: ["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"],
      required: true,
    },
    note: { type: String, trim: true },
    receivedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

ShopPaymentSchema.index({ shopId: 1, paymentMonth: 1 }, { unique: true });
ShopPaymentSchema.index({ paymentDate: -1 });

export default mongoose.models.ShopPayment ||
  mongoose.model("ShopPayment", ShopPaymentSchema);
