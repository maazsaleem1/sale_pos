import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { updateProductReviewStatusSchema } from "@/schemas";
import {
  listProductReviews,
  updateProductReviewStatus,
  deleteProductReview,
} from "@/services/product-review.service";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;

  try {
    if (req.method === "GET") {
      const reviews = await listProductReviews(shopId, {
        status: req.query.status || "pending",
        q: req.query.q,
      });
      return res.json({ reviews, count: reviews.length });
    }

    if (req.method === "PATCH") {
      const parsed = updateProductReviewStatusSchema.safeParse(parseBody(req));
      if (!parsed.success) {
        return jsonError(
          res,
          400,
          parsed.error.issues[0]?.message || "Invalid",
        );
      }
      const review = await updateProductReviewStatus(shopId, parsed.data);
      return res.json({ review });
    }

    if (req.method === "DELETE") {
      const id = req.query.id || parseBody(req)?.id;
      if (!id) return jsonError(res, 400, "Review id required");
      await deleteProductReview(shopId, id);
      return res.json({ ok: true });
    }

    return jsonError(res, 405, "Method not allowed");
  } catch (err) {
    console.error("[reviews]", err);
    return jsonError(res, 400, err.message || "Failed");
  }
}
