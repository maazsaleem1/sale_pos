import mongoose from "mongoose";

const SIZE_VALUES = ["XS", "S", "M", "L", "XL", "XXL"];

const ProductVariantSchema = new mongoose.Schema(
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
    sku: { type: String, trim: true },
    barcode: { type: String, trim: true },
    color: { type: String, default: null },
    size: {
      type: String,
      default: null,
      validate: {
        validator(v) {
          return v == null || SIZE_VALUES.includes(v);
        },
        message: "{VALUE} is not a valid size",
      },
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: [0, "Stock quantity cannot be negative"],
    },
    purchasePrice: { type: Number, required: true },
    /** Pieces grouped by purchase cost, e.g. [{ quantity: 10, unitCost: 800 }] */
    costLayers: {
      type: [
        {
          quantity: { type: Number, required: true, min: 0 },
          unitCost: { type: Number, required: true, min: 0 },
          _id: false,
        },
      ],
      default: [],
    },
    defaultSalePrice: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

ProductVariantSchema.index({ shopId: 1, productId: 1 });
ProductVariantSchema.index({ shopId: 1, isActive: 1, stockQuantity: 1 });
ProductVariantSchema.index({ barcode: 1 }, { sparse: true });
ProductVariantSchema.index({ sku: 1 }, { sparse: true });
ProductVariantSchema.index({ stockQuantity: 1 });

// Hot-reload can keep an old schema without costLayers — force refresh.
if (mongoose.models.ProductVariant) {
  delete mongoose.models.ProductVariant;
}

export default mongoose.model("ProductVariant", ProductVariantSchema);
