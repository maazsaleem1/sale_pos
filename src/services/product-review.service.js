import mongoose from "mongoose";
import ProductReview from "@/models/ProductReview";
import Product from "@/models/Product";
import Shop from "@/models/Shop";
import { isShopAccessActive } from "@/lib/permissions";

async function assertShopPublic(shopId) {
  if (!shopId || !mongoose.Types.ObjectId.isValid(String(shopId))) {
    throw new Error("Valid shopId is required");
  }
  const shop = await Shop.findById(shopId)
    .select("accessStatus accessEndDate")
    .lean();
  if (!shop) throw new Error("Shop not found");
  if (!isShopAccessActive(shop)) throw new Error("Shop catalog unavailable");
  return shop;
}

export async function createProductReview(data) {
  await assertShopPublic(data.shopId);

  if (!mongoose.Types.ObjectId.isValid(String(data.productId))) {
    throw new Error("Valid productId is required");
  }

  const product = await Product.findOne({
    _id: data.productId,
    shopId: data.shopId,
    isActive: true,
  })
    .select("productName")
    .lean();
  if (!product) throw new Error("Product not found");

  const review = await ProductReview.create({
    shopId: data.shopId,
    productId: data.productId,
    productName: data.productName || product.productName,
    customerName: data.customerName,
    customerEmail: data.customerEmail || null,
    rating: data.rating,
    reviewTitle: data.reviewTitle || null,
    reviewText: data.reviewText,
    status: "pending",
  });

  return review.toObject();
}

export async function listPublicApprovedReviews(shopId, productId) {
  await assertShopPublic(shopId);
  const query = {
    shopId,
    status: "approved",
  };
  if (productId) query.productId = productId;

  return ProductReview.find(query)
    .sort({ createdAt: -1 })
    .select(
      "productId productName customerName rating reviewTitle reviewText createdAt",
    )
    .lean();
}

export async function listProductReviews(shopId, { status, q } = {}) {
  const query = { shopId };
  if (status && status !== "All") query.status = status;

  let reviews = await ProductReview.find(query).sort({ createdAt: -1 }).lean();

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    reviews = reviews.filter((r) => {
      const blob = [
        r.customerName,
        r.customerEmail,
        r.productName,
        r.reviewTitle,
        r.reviewText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(term);
    });
  }

  return reviews.map((r) => ({ ...r, id: String(r._id) }));
}

export async function updateProductReviewStatus(shopId, { id, status }) {
  const review = await ProductReview.findOne({ _id: id, shopId });
  if (!review) throw new Error("Review not found");
  review.status = status;
  await review.save();
  return review.toObject();
}

export async function deleteProductReview(shopId, id) {
  const result = await ProductReview.deleteOne({ _id: id, shopId });
  if (!result.deletedCount) throw new Error("Review not found");
  return { ok: true };
}
