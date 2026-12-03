import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import {
  listWebsiteCategoryTree,
  listWebsiteCategoriesForSelect,
  createWebsiteCategory,
  updateWebsiteCategory,
  deleteWebsiteCategory,
  seedDefaultWebsiteMenu,
} from "@/services/website-category.service";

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
      if (req.query.select === "1") {
        const categories = await listWebsiteCategoriesForSelect(shopId);
        return res.json({ categories });
      }
      await seedDefaultWebsiteMenu(shopId);
      const tree = await listWebsiteCategoryTree(shopId);
      return res.json({ tree });
    }

    if (req.method === "POST") {
      const body = parseBody(req);
      if (body.action === "seed") {
        const result = await seedDefaultWebsiteMenu(shopId);
        const tree = await listWebsiteCategoryTree(shopId);
        return res.json({ ...result, tree });
      }
      const category = await createWebsiteCategory(shopId, body);
      return res.status(201).json({ category });
    }

    if (req.method === "PATCH") {
      const body = parseBody(req);
      const id = body.id || req.query.id;
      if (!id) return jsonError(res, 400, "Category id required");
      const category = await updateWebsiteCategory(shopId, { ...body, id });
      return res.json({ category });
    }

    if (req.method === "DELETE") {
      const body = parseBody(req) || {};
      const id = body.id || req.query.id;
      if (!id) return jsonError(res, 400, "Category id required");
      await deleteWebsiteCategory(shopId, id);
      return res.json({ ok: true });
    }

    return jsonError(res, 405, "Method not allowed");
  } catch (err) {
    console.error("[website-categories]", err);
    return jsonError(res, 400, err.message || "Failed");
  }
}
