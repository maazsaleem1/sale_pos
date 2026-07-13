import mongoose from "mongoose";

const BrandSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

BrandSchema.index({ shopId: 1, name: 1 }, { unique: true });

export default mongoose.models.Brand || mongoose.model("Brand", BrandSchema);
