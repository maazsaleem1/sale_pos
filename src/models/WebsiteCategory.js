import mongoose from "mongoose";

/**
 * Nested website menu tree (Mens → Tshirt → Dropshoulder).
 * Leaf nodes are assigned to products via Product.websiteCategoryId.
 */
const WebsiteCategorySchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WebsiteCategory",
      default: null,
    },
    /** alpha = S–XXXL, waist = 28–44; null = inherit from ancestor */
    sizeChart: {
      type: String,
      enum: ["alpha", "waist"],
      default: null,
    },
    /**
     * special: "newArrival" = virtual filter (products.isNewArrival),
     * not used as product.websiteCategoryId
     */
    special: {
      type: String,
      enum: ["newArrival"],
      default: null,
    },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

WebsiteCategorySchema.index({ shopId: 1, parentId: 1, sortOrder: 1 });
WebsiteCategorySchema.index({ shopId: 1, slug: 1 }, { unique: true });

if (mongoose.models.WebsiteCategory) {
  delete mongoose.models.WebsiteCategory;
}

export default mongoose.model("WebsiteCategory", WebsiteCategorySchema);
