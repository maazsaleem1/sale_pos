import mongoose from "mongoose";
import Shop from "@/models/Shop";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Category from "@/models/Category";
// Required so populate("brandId") works on Vercel cold starts
import "@/models/Brand";
import { isShopAccessActive } from "@/lib/permissions";
import {
  getSizeChoicesForProductType,
  getSizeChoicesForChart,
  getProductTypeLabel,
  PRESET_PRODUCT_TYPES,
} from "@/lib/product-types";
import {
  findCategoryBySlug,
  getCategorySubtreeIds,
  resolveSizeChart,
  listWebsiteCategoriesFlat,
} from "@/services/website-category.service";
import SizeChart from "@/models/SizeChart";
import { mapSizeChartPublic } from "@/services/size-chart.service";

function toId(value) {
  if (!value) return null;
  if (typeof value === "object" && value._id) return String(value._id);
  return String(value);
}

/**
 * Sizes come from admin clicks (product.websiteSizes), NOT stock qty.
 * Chart depends on productType (S–XXL vs waist 28–44).
 */
function buildSizeOptions(websiteSizes = [], productType = "Tshirt") {
  const choices = getSizeChoicesForProductType(productType);
  const selected = new Set((websiteSizes || []).map(String));
  return choices.map((size) => {
    const available = selected.has(size);
    return {
      size,
      available,
      disabled: !available,
    };
  });
}

function buildSalePrices(product, sellingPrice) {
  const listed = Number(product.defaultSalePrice || 0);
  const online =
    product.onlineSalePrice != null && product.onlineSalePrice !== ""
      ? Number(product.onlineSalePrice)
      : null;

  // Sale UI: before = higher listed, after = website selling price
  let priceBefore = null;
  let priceAfter = sellingPrice;
  let onSale = false;

  if (online != null && listed > online) {
    priceBefore = listed;
    priceAfter = online;
    onSale = true;
  } else if (online != null && online > listed && listed > 0) {
    // Online higher than POS list — still show both, sale badge off
    priceBefore = listed;
    priceAfter = online;
    onSale = false;
  } else {
    priceBefore = null;
    priceAfter = sellingPrice;
    onSale = false;
  }

  return {
    price: priceAfter,
    priceBefore,
    priceAfter,
    onSale,
    saleLabel: onSale ? "Sale" : null,
    posSalePrice: listed,
    onlineSalePrice: online,
  };
}

export function mapPublicProduct(
  product,
  variants = [],
  categoryMeta = null,
  sizeGuide = null,
) {
  const activeVariants = variants.filter((v) => v.isActive !== false);
  const sellingPrice =
    product.onlineSalePrice != null && product.onlineSalePrice !== ""
      ? Number(product.onlineSalePrice)
      : Number(product.defaultSalePrice || 0);

  const productType = product.productType || null;
  const websiteSizes = Array.isArray(product.websiteSizes)
    ? product.websiteSizes.map(String)
    : [];
  const sizeChart = categoryMeta?.sizeChart || null;
  const sizeOptions = sizeChart
    ? getSizeChoicesForChart(sizeChart).map((size) => {
        const available = new Set(websiteSizes).has(size);
        return { size, available, disabled: !available };
      })
    : buildSizeOptions(websiteSizes, productType || "Tshirt");
  const availableSizeSet = new Set(
    sizeOptions.filter((o) => o.available).map((o) => o.size),
  );
  const sale = buildSalePrices(product, sellingPrice);

  const websiteColors = Array.isArray(product.websiteColors)
    ? product.websiteColors
        .filter((c) => c?.name && c?.imageUrl)
        .slice(0, 8)
        .map((c) => ({
          name: String(c.name),
          hex: c.hex || "#cccccc",
          imageUrl: String(c.imageUrl),
          available: true,
          disabled: false,
        }))
    : [];
  /** Swatches for Multikart-style COLOR row — click → swap main image */
  const colorOptions = websiteColors;

  const colors = websiteColors.length
    ? websiteColors.map((c) => c.name)
    : [
        ...new Set(
          activeVariants
            .map((v) => v.color)
            .filter((c) => c != null && String(c).trim()),
        ),
      ];

  // Only expose variants whose size is marked available on website (or size-less)
  const publicVariants = activeVariants
    .filter((v) => {
      if (v.size == null || String(v.size).trim() === "") return true;
      return availableSizeSet.has(String(v.size));
    })
    .map((v) => ({
      id: String(v._id),
      color: v.color || null,
      size: v.size || null,
      available: true,
      disabled: false,
      price: Number(v.defaultSalePrice || sellingPrice),
    }));

  return {
    id: String(product._id),
    name: product.productName,
    articleNo: product.articleNo || null,
    description: product.description || null,
    productType,
    productTypeLabel: getProductTypeLabel(productType),
    websiteCategoryId: product.websiteCategoryId
      ? String(
          typeof product.websiteCategoryId === "object" &&
            product.websiteCategoryId._id
            ? product.websiteCategoryId._id
            : product.websiteCategoryId,
        )
      : null,
    websiteCategory: categoryMeta
      ? {
          id: categoryMeta.id,
          name: categoryMeta.name,
          slug: categoryMeta.slug,
          pathLabel: categoryMeta.pathLabel || categoryMeta.name,
          sizeChart: categoryMeta.sizeChart || null,
        }
      : null,
    isNewArrival: !!product.isNewArrival,
    sizeGuide: sizeGuide || null,
    images: Array.isArray(product.images) ? product.images.slice(0, 4) : [],
    /** Main / thumbnail — first gallery URL (website Multikart imageUrl) */
    imageUrl:
      Array.isArray(product.images) && product.images[0]
        ? product.images[0]
        : null,
    ...sale,
    category: product.categoryId
      ? {
          id: toId(product.categoryId),
          name: product.categoryId?.name || null,
        }
      : null,
    brand: product.brandId
      ? {
          id: toId(product.brandId),
          name: product.brandId?.name || null,
        }
      : null,
    hasColor: websiteColors.length > 0 || !!product.hasColor,
    hasSize: websiteSizes.length > 0 || !!product.hasSize,
    colors,
    websiteColors,
    /** COLOR swatches: click → set product image to color.imageUrl */
    colorOptions,
    /** Admin-selected sizes only (no piece counts) */
    sizes: websiteSizes,
    websiteSizes,
    /** PDP: available = clickable; disabled = cross / off — NO stock numbers */
    sizeOptions,
    /** true if at least one website size selected (or size-less product) */
    inStock:
      websiteSizes.length > 0 ||
      (!product.hasSize && activeVariants.length > 0),
    variants: publicVariants,
    updatedAt: product.updatedAt || null,
  };
}

export async function resolvePublicShop(shopId) {
  if (!shopId || !mongoose.Types.ObjectId.isValid(String(shopId))) {
    return { error: { status: 400, message: "Valid shopId is required" } };
  }
  const shop = await Shop.findById(shopId)
    .select("shopName marketName accessStatus accessEndDate")
    .lean();
  if (!shop) {
    return { error: { status: 404, message: "Shop not found" } };
  }
  if (!isShopAccessActive(shop)) {
    return { error: { status: 403, message: "Shop catalog unavailable" } };
  }
  return {
    shop: {
      id: String(shop._id),
      name: shop.shopName,
      marketName: shop.marketName || null,
    },
  };
}

async function buildCategoryMetaMap(shopId, products) {
  const flat = await listWebsiteCategoriesFlat(shopId);
  const map = new Map(flat.map((c) => [String(c._id), c]));
  const metaById = {};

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

  for (const p of products) {
    if (!p.websiteCategoryId) continue;
    const id = String(
      typeof p.websiteCategoryId === "object" && p.websiteCategoryId._id
        ? p.websiteCategoryId._id
        : p.websiteCategoryId,
    );
    if (metaById[id]) continue;
    const c = map.get(id);
    if (!c) continue;
    metaById[id] = {
      id,
      name: c.name,
      slug: c.slug,
      pathLabel: pathLabel(c),
      sizeChart: resolveSizeChart(map, id),
    };
  }
  return metaById;
}

export async function listPublicProducts(
  shopId,
  {
    categoryId,
    productType,
    websiteCategoryId,
    categorySlug,
    newArrival,
    q,
    limit,
  } = {},
) {
  const query = {
    shopId,
    isActive: true,
    showOnWebsite: true,
  };
  if (categoryId && mongoose.Types.ObjectId.isValid(String(categoryId))) {
    query.categoryId = categoryId;
  }
  if (productType && String(productType).trim()) {
    query.productType = String(productType).trim();
  }

  const wantNew =
    newArrival === true ||
    newArrival === "1" ||
    newArrival === "true" ||
    String(categorySlug || "").toLowerCase() === "new-arrival";

  if (wantNew) {
    query.isNewArrival = true;
  } else {
    let catId = websiteCategoryId || null;
    if (!catId && categorySlug) {
      const found = await findCategoryBySlug(shopId, categorySlug);
      if (found?.special === "newArrival") {
        query.isNewArrival = true;
      } else if (found) {
        catId = String(found._id);
      } else {
        return [];
      }
    }
    if (catId && mongoose.Types.ObjectId.isValid(String(catId))) {
      const ids = await getCategorySubtreeIds(shopId, catId);
      query.websiteCategoryId = {
        $in: ids.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }
  }

  if (q && String(q).trim()) {
    const term = String(q).trim();
    query.$or = [
      { productName: { $regex: term, $options: "i" } },
      { articleNo: { $regex: term, $options: "i" } },
      { description: { $regex: term, $options: "i" } },
    ];
  }

  const take = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const products = await Product.find(query)
    .populate("brandId", "name")
    .populate("categoryId", "name")
    .sort({ updatedAt: -1 })
    .limit(take)
    .lean();

  const ids = products.map((p) => p._id);
  const variants = ids.length
    ? await ProductVariant.find({
        shopId,
        productId: { $in: ids },
        isActive: true,
      })
        .select(
          "productId color size stockQuantity defaultSalePrice barcode isActive",
        )
        .lean()
    : [];

  const byProduct = {};
  for (const v of variants) {
    const key = String(v.productId);
    if (!byProduct[key]) byProduct[key] = [];
    byProduct[key].push(v);
  }

  const metaMap = await buildCategoryMetaMap(shopId, products);
  const guideMap = await buildSizeGuideMap(shopId, products);

  return products.map((p) => {
    const cid = p.websiteCategoryId ? String(p.websiteCategoryId) : null;
    const sid = p.sizeChartId ? String(p.sizeChartId) : null;
    const guide =
      p.showSizeGuide !== false && sid ? guideMap[sid] || null : null;
    return mapPublicProduct(
      p,
      byProduct[String(p._id)] || [],
      cid ? metaMap[cid] || null : null,
      guide,
    );
  });
}

export async function getPublicProduct(shopId, productId) {
  if (!mongoose.Types.ObjectId.isValid(String(productId))) return null;
  const product = await Product.findOne({
    _id: productId,
    shopId,
    isActive: true,
    showOnWebsite: true,
  })
    .populate("brandId", "name")
    .populate("categoryId", "name")
    .lean();
  if (!product) return null;

  const variants = await ProductVariant.find({
    shopId,
    productId: product._id,
    isActive: true,
  })
    .select(
      "productId color size stockQuantity defaultSalePrice barcode isActive",
    )
    .lean();

  const metaMap = await buildCategoryMetaMap(shopId, [product]);
  const guideMap = await buildSizeGuideMap(shopId, [product]);
  const cid = product.websiteCategoryId
    ? String(product.websiteCategoryId)
    : null;
  const sid = product.sizeChartId ? String(product.sizeChartId) : null;
  const guide =
    product.showSizeGuide !== false && sid ? guideMap[sid] || null : null;
  return mapPublicProduct(
    product,
    variants,
    cid ? metaMap[cid] || null : null,
    guide,
  );
}

async function buildSizeGuideMap(shopId, products) {
  const ids = [
    ...new Set(
      products
        .filter((p) => p.showSizeGuide !== false && p.sizeChartId)
        .map((p) => String(p.sizeChartId)),
    ),
  ].filter((id) => mongoose.Types.ObjectId.isValid(id));

  if (!ids.length) return {};

  const charts = await SizeChart.find({
    shopId,
    _id: { $in: ids },
    isActive: true,
  }).lean();

  const map = {};
  for (const c of charts) {
    map[String(c._id)] = mapSizeChartPublic(c);
  }
  return map;
}

export async function listPublicCategories(shopId) {
  const products = await Product.find({
    shopId,
    isActive: true,
    showOnWebsite: true,
    categoryId: { $ne: null },
  })
    .select("categoryId")
    .lean();

  const counts = {};
  for (const p of products) {
    const id = String(p.categoryId);
    counts[id] = (counts[id] || 0) + 1;
  }
  const ids = Object.keys(counts);
  if (!ids.length) return [];

  const categories = await Category.find({
    shopId,
    _id: { $in: ids },
  })
    .select("name")
    .sort({ name: 1 })
    .lean();

  return categories.map((c) => ({
    id: String(c._id),
    name: c.name,
    productCount: counts[String(c._id)] || 0,
  }));
}

/** Website chips: presets + custom Other names, with counts */
export async function listPublicProductTypes(shopId) {
  const rows = await Product.aggregate([
    {
      $match: {
        shopId: new mongoose.Types.ObjectId(String(shopId)),
        isActive: true,
        showOnWebsite: true,
        productType: { $nin: [null, "", "Other"] },
      },
    },
    { $group: { _id: "$productType", productCount: { $sum: 1 } } },
    { $sort: { productCount: -1, _id: 1 } },
  ]);

  const presetMap = Object.fromEntries(
    PRESET_PRODUCT_TYPES.map((t) => [t.value, t]),
  );

  return rows.map((r) => {
    const value = String(r._id);
    const preset = presetMap[value];
    return {
      id: value,
      value,
      name: preset?.label || value,
      label: preset?.label || value,
      sizeChart: preset?.sizeChart || "alpha",
      isCustom: !preset,
      productCount: r.productCount || 0,
    };
  });
}
