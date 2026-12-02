import { connectDB } from "@/lib/db";
import { jsonError, parseBody } from "@/lib/permissions";
import { applyPublicCors, handlePublicOptions } from "@/lib/public-api";
import { createProductReviewSchema } from "@/schemas";
import {
  createProductReview,
  listPublicApprovedReviews,
} from "@/services/product-review.service";

export default async function handler(req, res) {
  if (handlePublicOptions(req, res)) return;
  applyPublicCors(req, res);

  try {
    await connectDB();

    if (req.method === "GET") {
      const shopId = req.query.shopId;
      if (!shopId) return jsonError(res, 400, "shopId is required");
      const reviews = await listPublicApprovedReviews(
        shopId,
        req.query.productId || null,
      );
      return res.json({ count: reviews.length, reviews });
    }

    if (req.method === "POST") {
      const parsed = createProductReviewSchema.safeParse(parseBody(req));
      if (!parsed.success) {
        return jsonError(
          res,
          400,
          parsed.error.issues[0]?.message || "Invalid",
        );
      }
      const review = await createProductReview(parsed.data);
      return res.status(201).json({ review });
    }

    return jsonError(res, 405, "Method not allowed");
  } catch (err) {
    console.error("[public/reviews]", err);
    return jsonError(res, 400, err.message || "Failed");
  }
}
