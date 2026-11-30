import mongoose from "mongoose";

const ProductSnapshotSchema = new mongoose.Schema(
  {
    productName: { type: String, required: true },
    articleNo: { type: String },
    brandName: { type: String },
    categoryName: { type: String },
    color: { type: String },
    size: { type: String },
  },
  { _id: false }
);

const SaleItemSchema = new mongoose.Schema(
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
    productSnapshot: { type: ProductSnapshotSchema, required: true },
    quantity: { type: Number, required: true, min: 1 },
    /** Cost per unit at sale time (from variant purchasePrice) */
    purchaseUnitPrice: { type: Number, required: true, default: 0 },
    originalUnitPrice: { type: Number, required: true },
    finalUnitPrice: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

SaleItemSchema.index({ saleId: 1 });
SaleItemSchema.index({ productVariantId: 1 });
SaleItemSchema.index({ createdAt: 1 });
SaleItemSchema.index({ shopId: 1, productId: 1 });
SaleItemSchema.index({ shopId: 1, createdAt: -1 });

export default mongoose.models.SaleItem ||
  mongoose.model("SaleItem", SaleItemSchema);
