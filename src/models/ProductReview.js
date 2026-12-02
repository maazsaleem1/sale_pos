import mongoose from "mongoose";

const ProductReviewSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    productName: { type: String, trim: true },
    customerName: { type: String, trim: true },
    customerEmail: { type: String, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    reviewTitle: { type: String, trim: true },
    reviewText: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
  },
  { timestamps: true },
);

ProductReviewSchema.index({ shopId: 1, status: 1, createdAt: -1 });
ProductReviewSchema.index({ shopId: 1, productId: 1, status: 1 });

export default mongoose.models.ProductReview ||
  mongoose.model("ProductReview", ProductReviewSchema);
