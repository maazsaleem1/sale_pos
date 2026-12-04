import mongoose from "mongoose";

/**
 * Reusable measurement size guide (admin Size Charts).
 * Linked to products via Product.sizeChartId → shown on website PDP.
 */
const SizeChartSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    /** Display label e.g. Trousers, T-Shirt — free text or product type */
    categoryLabel: { type: String, trim: true, default: "" },
    unit: {
      type: String,
      enum: ["inches", "cm"],
      default: "inches",
    },
    /**
     * Column headers. First should be "Size".
     * e.g. ["Size", "Waist", "Length", "Thigh", "Bottom"]
     */
    columns: {
      type: [String],
      default: ["Size", "Waist", "Length"],
    },
    /**
     * Rows as objects keyed by column name.
     * e.g. { Size: "S", Waist: "28–30", Length: "39" }
     */
    rows: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

SizeChartSchema.index({ shopId: 1, createdAt: -1 });
SizeChartSchema.index({ shopId: 1, name: 1 });

if (mongoose.models.SizeChart) {
  delete mongoose.models.SizeChart;
}

export default mongoose.model("SizeChart", SizeChartSchema);
