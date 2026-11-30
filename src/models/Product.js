import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    articleNo: { type: String, trim: true },
    productName: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    hasColor: { type: Boolean, default: false },
    hasSize: { type: Boolean, default: false },
    defaultPurchasePrice: { type: Number, required: true },
    defaultSalePrice: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ProductSchema.index({ shopId: 1, articleNo: 1 });
ProductSchema.index({ shopId: 1, isActive: 1, createdAt: -1 });
ProductSchema.index({ productName: "text", articleNo: "text" });
ProductSchema.index({ brandId: 1 });
ProductSchema.index({ categoryId: 1 });

export default mongoose.models.Product ||
  mongoose.model("Product", ProductSchema);
