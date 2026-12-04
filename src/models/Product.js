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
    /** Default / last supplier this product is bought from */
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    articleNo: { type: String, trim: true },
    productName: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    /** Tshirt | Shirt | Pants | Trouser | … — website filter chips (legacy + sizes) */
    productType: { type: String, trim: true, default: null },
    /** Leaf node in WebsiteCategory tree (Mens → Tshirt → Dropshoulder) */
    websiteCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WebsiteCategory",
      default: null,
    },
    /** Shown under website "New Arrival" menu */
    isNewArrival: { type: Boolean, default: false },
    /** Measurement guide table from Size Charts admin */
    sizeChartId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SizeChart",
      default: null,
    },
    /** When true and sizeChartId set → show guide on website PDP */
    showSizeGuide: { type: Boolean, default: true },
    hasColor: { type: Boolean, default: false },
    hasSize: { type: Boolean, default: false },
    defaultPurchasePrice: { type: Number, required: true },
    defaultSalePrice: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
    /** Show this product on the public online storefront */
    showOnWebsite: { type: Boolean, default: false },
    /** Online catalog price; falls back to defaultSalePrice when null */
    onlineSalePrice: { type: Number, default: null },
    /** Public image URLs (Cloudinary, Firebase, CDN, etc.) */
    images: { type: [String], default: [] },
    /**
     * Sizes shop owner marks available on the website (click in admin).
     * Not derived from stock counts — website must not show piece qty.
     */
    websiteSizes: { type: [String], default: [] },
    /**
     * Colours for website: click swatch → show that colour's image.
     * [{ name, hex, imageUrl }]
     */
    websiteColors: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          hex: { type: String, default: "#cccccc" },
          imageUrl: { type: String, required: true, trim: true },
          _id: false,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

ProductSchema.index({ shopId: 1, articleNo: 1 });
ProductSchema.index({ shopId: 1, isActive: 1, createdAt: -1 });
ProductSchema.index({ shopId: 1, showOnWebsite: 1, isActive: 1 });
ProductSchema.index({ shopId: 1, showOnWebsite: 1, productType: 1 });
ProductSchema.index({ shopId: 1, showOnWebsite: 1, websiteCategoryId: 1 });
ProductSchema.index({ shopId: 1, showOnWebsite: 1, isNewArrival: 1 });
ProductSchema.index({ productName: "text", articleNo: "text" });
ProductSchema.index({ brandId: 1 });
ProductSchema.index({ categoryId: 1 });
ProductSchema.index({ supplierId: 1 });

if (mongoose.models.Product) {
  delete mongoose.models.Product;
}

export default mongoose.model("Product", ProductSchema);
