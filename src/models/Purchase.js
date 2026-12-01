import mongoose from "mongoose";

const PurchaseSchema = new mongoose.Schema(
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
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    productVariantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      required: true,
    },
    invoiceNo: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["PAID", "PARTIAL", "UNPAID"],
      default: "UNPAID",
    },
    note: { type: String, trim: true, default: "" },
    createdByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
);

PurchaseSchema.index({ shopId: 1, supplierId: 1, createdAt: -1 });
PurchaseSchema.index({ shopId: 1, paymentStatus: 1 });
PurchaseSchema.index({ shopId: 1, invoiceNo: 1 }, { unique: true });

if (mongoose.models.Purchase) {
  delete mongoose.models.Purchase;
}

export default mongoose.model("Purchase", PurchaseSchema);
