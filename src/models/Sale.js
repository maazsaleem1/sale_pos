import mongoose from "mongoose";

const SaleSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    invoiceNo: { type: String, required: true, trim: true },
    soldByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    customerName: { type: String, trim: true },
    customerPhone: { type: String, trim: true },
    customerEmail: { type: String, trim: true },
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    /** How much customer has paid so far (for credit installments) */
    amountPaid: { type: Number, default: 0, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER", "CREDIT"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["PAID", "PARTIAL", "UNPAID"],
      default: "PAID",
    },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

SaleSchema.index({ shopId: 1, invoiceNo: 1 }, { unique: true });
SaleSchema.index({ shopId: 1, createdAt: -1 });
SaleSchema.index({ shopId: 1, paymentStatus: 1 });
SaleSchema.index({ soldByUserId: 1 });

if (mongoose.models.Sale) {
  delete mongoose.models.Sale;
}

export default mongoose.model("Sale", SaleSchema);
