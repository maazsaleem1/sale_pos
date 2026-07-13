import mongoose from "mongoose";

const StockMovementSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    productVariantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      required: true,
    },
    movementType: {
      type: String,
      enum: ["STOCK_IN", "SALE", "RETURN", "ADJUSTMENT"],
      required: true,
    },
    quantity: { type: Number, required: true },
    note: { type: String, trim: true },
    createdByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

StockMovementSchema.index({ shopId: 1, productVariantId: 1 });
StockMovementSchema.index({ shopId: 1, createdAt: -1 });
StockMovementSchema.index({ shopId: 1, movementType: 1 });

export default mongoose.models.StockMovement ||
  mongoose.model("StockMovement", StockMovementSchema);
