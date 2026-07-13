import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Brand from "@/models/Brand";
import Category from "@/models/Category";
import StockMovement from "@/models/StockMovement";
import SaleItem from "@/models/SaleItem";
import mongoose from "mongoose";

export async function createProduct(shopId, data) {
  if (!data.variants?.length) {
    throw new Error("Product must have at least one variant");
  }

  const product = await Product.create({
    shopId,
    brandId: data.brandId || undefined,
    categoryId: data.categoryId || undefined,
    articleNo: data.articleNo || undefined,
    productName: data.productName,
    description: data.description || undefined,
    hasColor: !!data.hasColor,
    hasSize: !!data.hasSize,
    defaultPurchasePrice: data.defaultPurchasePrice,
    defaultSalePrice: data.defaultSalePrice,
    isActive: data.isActive !== false,
  });

  try {
    const variants = data.variants.map((v) => ({
      shopId,
      productId: product._id,
      sku: v.sku || undefined,
      barcode: v.barcode || undefined,
      color: data.hasColor ? v.color || null : null,
      size: data.hasSize ? v.size || null : null,
      stockQuantity: v.stockQuantity ?? 0,
      purchasePrice: v.purchasePrice,
      defaultSalePrice: v.defaultSalePrice,
      isActive: v.isActive !== false,
    }));

    await ProductVariant.insertMany(variants);
    const createdVariants = await ProductVariant.find({
      productId: product._id,
      shopId,
    });
    return { product, variants: createdVariants };
  } catch (err) {
    await Product.deleteOne({ _id: product._id });
    throw err;
  }
}

export async function getProductById(shopId, productId) {
  const product = await Product.findOne({ _id: productId, shopId })
    .populate("brandId", "name")
    .populate("categoryId", "name")
    .lean();
  if (!product) return null;
  const variants = await ProductVariant.find({
    shopId,
    productId,
  }).lean();

  const remainingQty = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0),
    0
  );
  const remainingCostValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0
  );
  const remainingSaleValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
    0
  );

  const [soldAgg] = await SaleItem.aggregate([
    {
      $match: {
        shopId: new mongoose.Types.ObjectId(String(shopId)),
        productId: new mongoose.Types.ObjectId(String(productId)),
      },
    },
    {
      $group: {
        _id: null,
        soldQty: { $sum: "$quantity" },
        soldRevenue: { $sum: "$lineTotal" },
        soldCost: {
          $sum: {
            $multiply: [
              "$quantity",
              { $ifNull: ["$purchaseUnitPrice", 0] },
            ],
          },
        },
      },
    },
  ]);

  const soldQty = soldAgg?.soldQty || 0;
  const soldRevenue = soldAgg?.soldRevenue || 0;
  const soldCost = soldAgg?.soldCost || 0;

  return {
    product,
    variants: variants.map((v) => ({
      ...v,
      stockCostValue:
        (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
      stockSaleValue:
        (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
    })),
    summary: {
      remainingQty,
      remainingCostValue,
      remainingSaleValue,
      soldQty,
      soldRevenue,
      soldCost,
      soldProfit: soldRevenue - soldCost,
    },
  };
}

export async function updateProduct(shopId, userId, data) {
  const product = await Product.findOne({ _id: data.id, shopId });
  if (!product) throw new Error("Product not found");

  const fields = [
    "productName",
    "articleNo",
    "description",
    "defaultPurchasePrice",
    "defaultSalePrice",
    "isActive",
  ];
  for (const key of fields) {
    if (data[key] !== undefined) product[key] = data[key];
  }
  if (data.brandId !== undefined) {
    product.brandId = data.brandId || null;
  }
  if (data.categoryId !== undefined) {
    product.categoryId = data.categoryId || null;
  }
  if (data.hasColor !== undefined) product.hasColor = !!data.hasColor;
  if (data.hasSize !== undefined) product.hasSize = !!data.hasSize;

  if (data.removeVariantIds?.length) {
    for (const variantId of data.removeVariantIds) {
      const variant = await ProductVariant.findOne({
        _id: variantId,
        shopId,
        productId: product._id,
      });
      if (!variant) continue;

      const sold = await SaleItem.exists({
        shopId,
        productVariantId: variant._id,
      });
      if (sold) {
        throw new Error(
          `Cannot remove ${variant.color || "-"} / ${variant.size || "-"} — already sold. Delete related sales first.`
        );
      }

      await StockMovement.deleteMany({
        shopId,
        productVariantId: variant._id,
      });
      await ProductVariant.deleteOne({ _id: variant._id, shopId });
    }

    const remaining = await ProductVariant.countDocuments({
      shopId,
      productId: product._id,
    });
    const incomingNew = (data.variants || []).filter(
      (v) => !v.id || String(v.id).startsWith("new-")
    ).length;
    if (remaining + incomingNew < 1) {
      throw new Error("Product must keep at least one variant");
    }
  }

  if (data.variants?.length) {
    for (const v of data.variants) {
      const isExisting =
        v.id && !String(v.id).startsWith("new-") && mongoose.Types.ObjectId.isValid(v.id);

      if (isExisting) {
        const variant = await ProductVariant.findOne({
          _id: v.id,
          shopId,
          productId: product._id,
        });
        if (!variant) continue;

        if (v.purchasePrice !== undefined) {
          variant.purchasePrice = v.purchasePrice;
        }
        if (v.defaultSalePrice !== undefined) {
          variant.defaultSalePrice = v.defaultSalePrice;
        }
        if (v.isActive !== undefined) variant.isActive = v.isActive;

        if (v.stockQuantity !== undefined) {
          const nextQty = Number(v.stockQuantity);
          const diff = nextQty - variant.stockQuantity;
          if (diff !== 0) {
            variant.stockQuantity = nextQty;
            await StockMovement.create({
              shopId,
              productVariantId: variant._id,
              movementType: "ADJUSTMENT",
              quantity: Math.abs(diff),
              note: diff > 0 ? `Stock set +${diff}` : `Stock set ${diff}`,
              createdByUserId: userId,
            });
          }
        }
        await variant.save();
        continue;
      }

      const color = v.color ? String(v.color).trim() : null;
      const size = v.size || null;
      if (color) product.hasColor = true;
      if (size) product.hasSize = true;

      const dupQuery = {
        shopId,
        productId: product._id,
        color: color || null,
        size: size || null,
      };
      const exists = await ProductVariant.findOne(dupQuery);
      if (exists) {
        throw new Error(
          `Variant already exists: ${color || "-"} / ${size || "-"}`
        );
      }

      const created = await ProductVariant.create({
        shopId,
        productId: product._id,
        color: color || null,
        size: size || null,
        stockQuantity: v.stockQuantity ?? 0,
        purchasePrice:
          v.purchasePrice ?? product.defaultPurchasePrice ?? 0,
        defaultSalePrice:
          v.defaultSalePrice ?? product.defaultSalePrice ?? 0,
        isActive: v.isActive !== false,
      });

      if ((v.stockQuantity ?? 0) > 0) {
        await StockMovement.create({
          shopId,
          productVariantId: created._id,
          movementType: "STOCK_IN",
          quantity: v.stockQuantity,
          note: "Opening stock on new variant",
          createdByUserId: userId,
        });
      }
    }
  }

  await product.save();
  return getProductById(shopId, product._id);
}

export async function deleteProduct(shopId, productId) {
  const product = await Product.findOne({ _id: productId, shopId });
  if (!product) throw new Error("Product not found");

  const sold = await SaleItem.exists({ shopId, productId });
  if (sold) {
    throw new Error(
      "Cannot delete product that was sold. Delete related sales first or keep the product."
    );
  }

  const variants = await ProductVariant.find({ shopId, productId }).select(
    "_id"
  );
  const variantIds = variants.map((v) => v._id);
  if (variantIds.length) {
    await StockMovement.deleteMany({
      shopId,
      productVariantId: { $in: variantIds },
    });
    await ProductVariant.deleteMany({ shopId, productId });
  }
  await Product.deleteOne({ _id: productId, shopId });
  return { ok: true };
}

export async function listInventoryProducts(shopId) {
  const products = await Product.find({ shopId })
    .populate("brandId", "name")
    .sort({ productName: 1 })
    .lean();
  const ids = products.map((p) => p._id);
  const variants = await ProductVariant.find({
    shopId,
    productId: { $in: ids },
  }).lean();
  const byProduct = {};
  for (const v of variants) {
    const key = String(v.productId);
    if (!byProduct[key]) byProduct[key] = [];
    byProduct[key].push(v);
  }
  return products.map((p) => {
    const vs = byProduct[String(p._id)] || [];
    const totalStock = vs.reduce((s, v) => s + (v.stockQuantity || 0), 0);
    const stockCostValue = vs.reduce(
      (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
      0
    );
    const stockSaleValue = vs.reduce(
      (s, v) => s + (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
      0
    );
    return {
      ...p,
      variantCount: vs.length,
      totalStock,
      stockCostValue,
      stockSaleValue,
      variants: vs,
    };
  });
}

export async function searchVariants(shopId, filters = {}) {
  const productQuery = { shopId, isActive: true };
  if (filters.brandId) productQuery.brandId = filters.brandId;
  if (filters.q) {
    productQuery.$or = [
      { productName: { $regex: filters.q, $options: "i" } },
      { articleNo: { $regex: filters.q, $options: "i" } },
    ];
  }

  const products = await Product.find(productQuery)
    .populate("brandId", "name")
    .populate("categoryId", "name")
    .lean();
  const productIds = products.map((p) => p._id);
  if (!productIds.length) return [];

  const variantQuery = {
    shopId,
    productId: { $in: productIds },
    isActive: true,
  };
  if (filters.color) variantQuery.color = filters.color;
  if (filters.size) variantQuery.size = filters.size;
  if (filters.barcode) variantQuery.barcode = filters.barcode;

  const variants = await ProductVariant.find(variantQuery).lean();
  const productMap = Object.fromEntries(
    products.map((p) => [String(p._id), p])
  );

  return variants
    .map((v) => {
      const p = productMap[String(v.productId)];
      if (!p) return null;
      return {
        ...v,
        productName: p.productName,
        articleNo: p.articleNo,
        brandName: p.brandId?.name || null,
        categoryName: p.categoryId?.name || null,
        hasColor: p.hasColor,
        hasSize: p.hasSize,
      };
    })
    .filter(Boolean);
}

export async function stockIn(shopId, userId, { productVariantId, quantity, note }) {
  const variant = await ProductVariant.findOneAndUpdate(
    { _id: productVariantId, shopId },
    { $inc: { stockQuantity: quantity } },
    { new: true }
  );
  if (!variant) throw new Error("Variant not found");

  await StockMovement.create({
    shopId,
    productVariantId,
    movementType: "STOCK_IN",
    quantity,
    note: note || "",
    createdByUserId: userId,
  });

  return variant;
}

export async function listLowStock(shopId, threshold = 5) {
  return ProductVariant.find({
    shopId,
    isActive: true,
    stockQuantity: { $lte: threshold },
  })
    .populate("productId", "productName articleNo")
    .lean();
}

export async function ensureBrand(shopId, name) {
  return Brand.findOneAndUpdate(
    { shopId, name },
    { shopId, name },
    { upsert: true, new: true }
  );
}

export async function ensureCategory(shopId, name) {
  return Category.findOneAndUpdate(
    { shopId, name },
    { shopId, name },
    { upsert: true, new: true }
  );
}
