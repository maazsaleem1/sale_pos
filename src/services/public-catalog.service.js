import mongoose from "mongoose";
import Shop from "@/models/Shop";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Category from "@/models/Category";
// Required so populate("brandId") works on Vercel cold starts
import "@/models/Brand";
import { isShopAccessActive } from "@/lib/permissions";

function toId(value) {
  if (!value) return null;
  if (typeof value === "object" && value._id) return String(value._id);
  return String(value);
}

export function mapPublicProduct(product, variants = []) {
  const activeVariants = variants.filter((v) => v.isActive !== false);
  const stockTotal = activeVariants.reduce(
    (sum, v) => sum + (v.stockQuantity || 0),
    0,
  );
  const onlinePrice =
    product.onlineSalePrice != null && product.onlineSalePrice !== ""
      ? Number(product.onlineSalePrice)
      : Number(product.defaultSalePrice || 0);

  const colors = [
    ...new Set(
      activeVariants
        .map((v) => v.color)
        .filter((c) => c != null && String(c).trim()),
    ),
  ];
  const sizes = [
    ...new Set(
      activeVariants
        .map((v) => v.size)
        .filter((s) => s != null && String(s).trim()),
    ),
  ];

  return {
    id: String(product._id),
    name: product.productName,
    articleNo: product.articleNo || null,
    description: product.description || null,
    images: Array.isArray(product.images) ? product.images : [],
    /** Main / thumbnail — first gallery URL (website Multikart imageUrl) */
    imageUrl: Array.isArray(product.images) && product.images[0]
      ? product.images[0]
      : null,
    price: onlinePrice,
    posSalePrice: Number(product.defaultSalePrice || 0),
    onlineSalePrice:
      product.onlineSalePrice != null ? Number(product.onlineSalePrice) : null,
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
    hasColor: !!product.hasColor,
    hasSize: !!product.hasSize,
    colors,
    sizes,
    stockTotal,
    inStock: stockTotal > 0,
    variants: activeVariants.map((v) => ({
      id: String(v._id),
      color: v.color || null,
      size: v.size || null,
      stock: Number(v.stockQuantity || 0),
      price: Number(v.defaultSalePrice || onlinePrice),
      barcode: v.barcode || null,
    })),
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

export async function listPublicProducts(shopId, { categoryId, q, limit } = {}) {
  const query = {
    shopId,
    isActive: true,
    showOnWebsite: true,
  };
  if (categoryId && mongoose.Types.ObjectId.isValid(String(categoryId))) {
    query.categoryId = categoryId;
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

  return products.map((p) =>
    mapPublicProduct(p, byProduct[String(p._id)] || []),
  );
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

  return mapPublicProduct(product, variants);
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
