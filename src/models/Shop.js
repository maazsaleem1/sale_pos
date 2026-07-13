import mongoose from "mongoose";

const ShopSchema = new mongoose.Schema(
  {
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    shopName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    marketName: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    monthlyFee: { type: Number, default: 5000 },
    accessStatus: {
      type: String,
      enum: ["ACTIVE", "BLOCKED"],
      default: "ACTIVE",
    },
    accessStartDate: { type: Date, required: true },
    accessEndDate: { type: Date, required: true },
  },
  { timestamps: true }
);

ShopSchema.index({ ownerUserId: 1 });
ShopSchema.index({ accessStatus: 1 });
ShopSchema.index({ accessEndDate: 1 });

export default mongoose.models.Shop || mongoose.model("Shop", ShopSchema);
