import mongoose from "mongoose";
import WebsiteCategory from "@/models/WebsiteCategory";
import Product from "@/models/Product";

function slugify(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Default Dressify Mens menu */
export const DEFAULT_WEBSITE_MENU = [
  {
    name: "New Arrival",
    slug: "new-arrival",
    special: "newArrival",
    sizeChart: null,
    children: [],
  },
  {
    name: "Mens",
    slug: "mens",
    sizeChart: null,
    children: [
      {
        name: "Tshirt",
        slug: "tshirt",
        sizeChart: "alpha",
        children: [
          { name: "Dropshoulder", slug: "dropshoulder" },
          { name: "PlainTees", slug: "plaintees" },
          { name: "Printed Tshirt", slug: "printed-tshirt" },
        ],
      },
      {
        name: "Shirts",
        slug: "shirts",
        sizeChart: "alpha",
        children: [
          { name: "Casual shirts", slug: "casual-shirts" },
          { name: "Formal shirts", slug: "formal-shirts" },
        ],
      },
      {
        name: "Pants",
        slug: "pants",
        sizeChart: "waist",
        children: [
          { name: "Cotton pants", slug: "cotton-pants" },
          { name: "Denim jeans", slug: "denim-jeans" },
        ],
      },
      {
        name: "Trouser",
        slug: "trouser",
        sizeChart: "alpha",
        children: [
          { name: "Baggy Trouser", slug: "baggy-trouser" },
          { name: "Plain Trouser", slug: "plain-trouser" },
        ],
      },
    ],
  },
];

async function createNode(shopId, node, parentId, sortOrder) {
  const cat = await WebsiteCategory.create({
    shopId,
    name: node.name,
    slug: node.slug || slugify(node.name),
    parentId: parentId || null,
    ...(node.sizeChart === "alpha" || node.sizeChart === "waist"
      ? { sizeChart: node.sizeChart }
      : {}),
    ...(node.special ? { special: node.special } : {}),
    sortOrder,
    isActive: true,
  });
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) {
    await createNode(shopId, kids[i], cat._id, i);
  }
  return cat;
}

/** Existing shops: Trouser menu must use S–XXXL, not waist 28–44 */
async function ensureTrouserAlphaChart(shopId) {
  await WebsiteCategory.updateMany(
    { shopId, slug: { $in: ["trouser", "baggy-trouser", "plain-trouser"] } },
    { $set: { sizeChart: "alpha" } },
  );
}

export async function seedDefaultWebsiteMenu(shopId) {
  const count = await WebsiteCategory.countDocuments({ shopId });
  if (count > 0) {
    await ensureTrouserAlphaChart(shopId);
    return { seeded: false, count };
  }
  for (let i = 0; i < DEFAULT_WEBSITE_MENU.length; i++) {
    await createNode(shopId, DEFAULT_WEBSITE_MENU[i], null, i);
  }
  const next = await WebsiteCategory.countDocuments({ shopId });
  return { seeded: true, count: next };
}

export async function listWebsiteCategoriesFlat(shopId) {
  return WebsiteCategory.find({ shopId })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
}

function buildTree(flat) {
  const byParent = new Map();
  for (const c of flat) {
    const key = c.parentId ? String(c.parentId) : "root";
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  }
  for (const list of byParent.values()) {
    list.sort(
      (a, b) =>
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        String(a.name).localeCompare(String(b.name)),
    );
  }

  function walk(parentKey) {
    return (byParent.get(parentKey) || []).map((c) => ({
      id: String(c._id),
      _id: c._id,
      name: c.name,
      slug: c.slug,
      parentId: c.parentId ? String(c.parentId) : null,
      sizeChart: c.sizeChart || null,
      special: c.special || null,
      sortOrder: c.sortOrder ?? 0,
      isActive: c.isActive !== false,
      children: walk(String(c._id)),
    }));
  }

  return walk("root");
}

export async function listWebsiteCategoryTree(
  shopId,
  { activeOnly = false } = {},
) {
  await seedDefaultWebsiteMenu(shopId);
  const query = { shopId };
  if (activeOnly) query.isActive = true;
  const flat = await listWebsiteCategoriesFlat(shopId);
  const filtered = activeOnly ? flat.filter((c) => c.isActive !== false) : flat;
  return buildTree(filtered);
}

/** Resolve sizeChart walking up parents */
export function resolveSizeChart(flatOrMap, categoryId) {
  const map =
    flatOrMap instanceof Map
      ? flatOrMap
      : new Map(flatOrMap.map((c) => [String(c._id || c.id), c]));
  let cur = map.get(String(categoryId));
  const guard = new Set();
  while (cur && !guard.has(String(cur._id || cur.id))) {
    guard.add(String(cur._id || cur.id));
    if (cur.sizeChart === "alpha" || cur.sizeChart === "waist") {
      return cur.sizeChart;
    }
    const pid = cur.parentId ? String(cur.parentId) : null;
    cur = pid ? map.get(pid) : null;
  }
  return "alpha";
}

/** All descendant ids including self */
export async function getCategorySubtreeIds(shopId, categoryId) {
  const flat = await listWebsiteCategoriesFlat(shopId);
  const childrenOf = new Map();
  for (const c of flat) {
    const key = c.parentId ? String(c.parentId) : "root";
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(String(c._id));
  }
  const out = [];
  const stack = [String(categoryId)];
  while (stack.length) {
    const id = stack.pop();
    out.push(id);
    for (const child of childrenOf.get(id) || []) stack.push(child);
  }
  return out;
}

export async function findCategoryBySlug(shopId, slug) {
  return WebsiteCategory.findOne({
    shopId,
    slug: String(slug || "")
      .trim()
      .toLowerCase(),
    isActive: true,
  }).lean();
}

export async function createWebsiteCategory(shopId, data) {
  const name = String(data.name || "").trim();
  if (!name) throw new Error("Name is required");
  let slug = data.slug ? slugify(data.slug) : slugify(name);
  if (!slug) slug = `cat-${Date.now()}`;

  let parentId = null;
  if (data.parentId) {
    if (!mongoose.Types.ObjectId.isValid(String(data.parentId))) {
      throw new Error("Invalid parent");
    }
    const parent = await WebsiteCategory.findOne({
      _id: data.parentId,
      shopId,
    }).lean();
    if (!parent) throw new Error("Parent not found");
    if (parent.special === "newArrival") {
      throw new Error("Cannot add children under New Arrival");
    }
    parentId = parent._id;
  }

  const siblings = await WebsiteCategory.countDocuments({
    shopId,
    parentId: parentId || null,
  });

  try {
    const payload = {
      shopId,
      name,
      slug,
      parentId,
      sortOrder: data.sortOrder != null ? Number(data.sortOrder) : siblings,
      isActive: data.isActive !== false,
    };
    if (data.sizeChart === "waist" || data.sizeChart === "alpha") {
      payload.sizeChart = data.sizeChart;
    }
    return await WebsiteCategory.create(payload);
  } catch (err) {
    if (err.code === 11000) throw new Error("Slug already exists");
    throw err;
  }
}

export async function updateWebsiteCategory(shopId, data) {
  const cat = await WebsiteCategory.findOne({ _id: data.id, shopId });
  if (!cat) throw new Error("Category not found");

  if (data.name != null) cat.name = String(data.name).trim();
  if (data.slug != null) cat.slug = slugify(data.slug) || cat.slug;
  if (data.sizeChart !== undefined) {
    cat.sizeChart =
      data.sizeChart === "waist" || data.sizeChart === "alpha"
        ? data.sizeChart
        : null;
  }
  if (data.sortOrder != null) cat.sortOrder = Number(data.sortOrder);
  if (data.isActive != null) cat.isActive = !!data.isActive;

  if (data.parentId !== undefined) {
    if (!data.parentId) {
      cat.parentId = null;
    } else {
      if (String(data.parentId) === String(cat._id)) {
        throw new Error("Category cannot be its own parent");
      }
      const parent = await WebsiteCategory.findOne({
        _id: data.parentId,
        shopId,
      }).lean();
      if (!parent) throw new Error("Parent not found");
      const subtree = await getCategorySubtreeIds(shopId, cat._id);
      if (subtree.includes(String(data.parentId))) {
        throw new Error("Cannot move under own child");
      }
      cat.parentId = parent._id;
    }
  }

  try {
    await cat.save();
  } catch (err) {
    if (err.code === 11000) throw new Error("Slug already exists");
    throw err;
  }
  return cat.toObject();
}

export async function deleteWebsiteCategory(shopId, id) {
  const cat = await WebsiteCategory.findOne({ _id: id, shopId }).lean();
  if (!cat) throw new Error("Category not found");
  if (cat.special === "newArrival") {
    throw new Error("Cannot delete New Arrival");
  }

  const childCount = await WebsiteCategory.countDocuments({
    shopId,
    parentId: id,
  });
  if (childCount > 0) {
    throw new Error("Remove child categories first");
  }

  const inUse = await Product.countDocuments({
    shopId,
    websiteCategoryId: id,
  });
  if (inUse > 0) {
    throw new Error(`${inUse} product(s) still use this category`);
  }

  await WebsiteCategory.deleteOne({ _id: id, shopId });
  return { ok: true };
}

/** Flat list for admin cascader with path labels */
export async function listWebsiteCategoriesForSelect(shopId) {
  await seedDefaultWebsiteMenu(shopId);
  const flat = await listWebsiteCategoriesFlat(shopId);
  const map = new Map(flat.map((c) => [String(c._id), c]));

  function pathLabel(c) {
    const parts = [c.name];
    let cur = c;
    const guard = new Set();
    while (cur?.parentId && !guard.has(String(cur._id))) {
      guard.add(String(cur._id));
      cur = map.get(String(cur.parentId));
      if (cur) parts.unshift(cur.name);
    }
    return parts.join(" › ");
  }

  const leavesAndNodes = flat
    .filter((c) => c.isActive !== false && c.special !== "newArrival")
    .map((c) => {
      const hasChildren = flat.some(
        (x) => x.parentId && String(x.parentId) === String(c._id),
      );
      return {
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        parentId: c.parentId ? String(c.parentId) : null,
        sizeChart: resolveSizeChart(map, c._id),
        pathLabel: pathLabel(c),
        isLeaf: !hasChildren,
      };
    })
    .sort((a, b) => a.pathLabel.localeCompare(b.pathLabel));

  return leavesAndNodes;
}

export { slugify, buildTree };
