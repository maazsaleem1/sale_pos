import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/permissions";
import { applyPublicCors, handlePublicOptions } from "@/lib/public-api";
import { resolvePublicShop } from "@/services/public-catalog.service";
import {
  listWebsiteCategoryTree,
  seedDefaultWebsiteMenu,
} from "@/services/website-category.service";
import Product from "@/models/Product";
import WebsiteCategory from "@/models/WebsiteCategory";

export default async function handler(req, res) {
  if (handlePublicOptions(req, res)) return;
  applyPublicCors(req, res);

  if (req.method !== "GET") {
    return jsonError(res, 405, "Method not allowed");
  }

  try {
    await connectDB();
    const shopId = req.query.shopId;
    const resolved = await resolvePublicShop(shopId);
    if (resolved.error) {
      return jsonError(res, resolved.error.status, resolved.error.message);
    }

    await seedDefaultWebsiteMenu(shopId);
    const tree = await listWebsiteCategoryTree(shopId, { activeOnly: true });

    const products = await Product.find({
      shopId,
      isActive: true,
      showOnWebsite: true,
    })
      .select("websiteCategoryId isNewArrival")
      .lean();

    const countByCat = {};
    let newArrivalCount = 0;
    for (const p of products) {
      if (p.isNewArrival) newArrivalCount += 1;
      if (p.websiteCategoryId) {
        const id = String(p.websiteCategoryId);
        countByCat[id] = (countByCat[id] || 0) + 1;
      }
    }

    const flat = await WebsiteCategory.find({ shopId, isActive: true })
      .select("_id parentId")
      .lean();
    const childrenOf = new Map();
    for (const c of flat) {
      const key = c.parentId ? String(c.parentId) : "root";
      if (!childrenOf.has(key)) childrenOf.set(key, []);
      childrenOf.get(key).push(String(c._id));
    }

    function subtreeCount(id) {
      let sum = countByCat[id] || 0;
      for (const child of childrenOf.get(id) || []) {
        sum += subtreeCount(child);
      }
      return sum;
    }

    function attachCounts(nodes) {
      return nodes.map((n) => {
        const children = attachCounts(n.children || []);
        const productCount =
          n.special === "newArrival" ? newArrivalCount : subtreeCount(n.id);
        return {
          id: n.id,
          name: n.name,
          slug: n.slug,
          special: n.special || null,
          sizeChart: n.sizeChart || null,
          productCount,
          children,
        };
      });
    }

    return res.json({
      shop: resolved.shop,
      categories: attachCounts(tree),
    });
  } catch (err) {
    console.error("[public/website-categories]", err);
    return jsonError(res, 500, err.message || "Failed");
  }
}
