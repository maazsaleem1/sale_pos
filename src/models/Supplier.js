import mongoose from "mongoose";

const SupplierSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

SupplierSchema.index({ shopId: 1, name: 1 }, { unique: true });

export default mongoose.models.Supplier ||
  mongoose.model("Supplier", SupplierSchema);
