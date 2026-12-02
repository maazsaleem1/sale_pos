import mongoose from "mongoose";

const OrderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productVariantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductVariant",
      default: null,
    },
    productName: { type: String, trim: true },
    sku: { type: String, trim: true },
    color: { type: String, default: null },
    size: { type: String, default: null },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: null },
  },
  { _id: false },
);

const OnlineOrderSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    orderNumber: { type: String, required: true, trim: true },
    orderDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["Pending", "Accepted", "Shipped", "Delivered", "Cancelled"],
      default: "Pending",
    },
    customer: {
      name: { type: String, trim: true },
      email: { type: String, trim: true },
      phone: { type: String, trim: true },
    },
    shippingAddress: { type: String, trim: true },
    paymentMethod: { type: String, default: "COD" },
    paymentStatus: { type: String, default: "Unpaid" },
    items: { type: [OrderItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    shipping: { type: Number, default: 249 },
    tax: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    trackingNumber: { type: String, default: null },
    stockDeducted: { type: Boolean, default: false },
    /** Customer confirmation email via EmailJS */
    confirmationEmailSent: { type: Boolean, default: false },
    confirmationEmailSentAt: { type: Date, default: null },
    confirmationEmailCount: { type: Number, default: 0 },
    notes: { type: String, default: null },
  },
  { timestamps: true },
);

OnlineOrderSchema.index({ shopId: 1, createdAt: -1 });
OnlineOrderSchema.index({ shopId: 1, status: 1, createdAt: -1 });
OnlineOrderSchema.index({ shopId: 1, orderNumber: 1 }, { unique: true });

export default mongoose.models.OnlineOrder ||
  mongoose.model("OnlineOrder", OnlineOrderSchema);
