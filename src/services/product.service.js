import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Brand from "@/models/Brand";
import Category from "@/models/Category";
import StockMovement from "@/models/StockMovement";
import SaleItem from "@/models/SaleItem";
import mongoose from "mongoose";
import {
  ensureCostLayers,
  addToCostLayers,
  removeFromCostLayers,
  applyLayersToVariant,
  normalizeUnitCost,
} from "@/lib/cost-layers";
import { generateBarcode } from "@/lib/barcode";

async function uniqueBarcode(shopId) {
  for (let i = 0; i < 8; i++) {
    const code = generateBarcode("POS");
    const exists = await ProductVariant.exists({ shopId, barcode: code });
    if (!exists) return code;
  }
  return generateBarcode("POS");
}

function normalizeWebsiteColors(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const row of list) {
    const name = String(row?.name || "").trim();
    const imageUrl = String(row?.imageUrl || "").trim();
    if (!name || !imageUrl) continue;
    out.push({
      name,
      hex: String(row?.hex || "#cccccc").trim() || "#cccccc",
      imageUrl,
    });
    if (out.length >= 8) break;
  }
  return out;
}

/** Assign barcode if missing (for older products). */
export async function ensureVariantBarcode(shopId, variant) {
  if (variant?.barcode) return variant;
  const code = await uniqueBarcode(shopId);
  await ProductVariant.updateOne(
    { _id: variant._id, shopId },
    { $set: { barcode: code } },
  );
  return { ...variant, barcode: code };
}

export async function createProduct(shopId, userId, data) {
  if (!data.variants?.length) {
    throw new Error("Product must have at least one variant");
  }

  const product = await Product.create({
    shopId,
    brandId: data.brandId || undefined,
    categoryId: data.categoryId || undefined,
    supplierId: data.supplierId || undefined,
    articleNo: data.articleNo || undefined,
    productName: data.productName,
    description: data.description || undefined,
    hasColor: !!data.hasColor,
    hasSize: !!data.hasSize,
    defaultPurchasePrice: data.defaultPurchasePrice,
    defaultSalePrice: data.defaultSalePrice,
    isActive: data.isActive !== false,
    showOnWebsite: !!data.showOnWebsite,
    productType: data.productType || null,
    websiteCategoryId: data.websiteCategoryId || undefined,
    isNewArrival: !!data.isNewArrival,
    sizeChartId: data.sizeChartId || undefined,
    showSizeGuide: data.showSizeGuide !== false,
    onlineSalePrice:
      data.onlineSalePrice != null && data.onlineSalePrice !== ""
        ? Number(data.onlineSalePrice)
        : null,
    images: Array.isArray(data.images)
      ? data.images
          .map((u) => String(u).trim())
          .filter(Boolean)
          .slice(0, 4)
      : [],
    websiteSizes: Array.isArray(data.websiteSizes)
      ? data.websiteSizes.map(String).filter(Boolean)
      : [],
    websiteColors: normalizeWebsiteColors(data.websiteColors),
  });

  try {
    const variants = [];
    for (const v of data.variants) {
      const stockQuantity = v.stockQuantity ?? 0;
      const purchasePrice = v.purchasePrice;
      variants.push({
        shopId,
        productId: product._id,
        sku: v.sku || undefined,
        barcode: v.barcode || (await uniqueBarcode(shopId)),
        color: data.hasColor ? v.color || null : null,
        size: data.hasSize ? v.size || null : null,
        stockQuantity,
        purchasePrice,
        costLayers:
          stockQuantity > 0
            ? [
                {
                  quantity: stockQuantity,
                  unitCost: normalizeUnitCost(purchasePrice),
                },
              ]
            : [],
        defaultSalePrice: v.defaultSalePrice,
        isActive: v.isActive !== false,
      });
    }

    await ProductVariant.insertMany(variants);
    const createdVariants = await ProductVariant.find({
      productId: product._id,
      shopId,
    });

    const stocked = createdVariants.filter((v) => (v.stockQuantity || 0) > 0);
    if (stocked.length) {
      await StockMovement.insertMany(
        stocked.map((v) => ({
          shopId,
          productVariantId: v._id,
          movementType: "STOCK_IN",
          quantity: v.stockQuantity,
          note: "Opening stock",
          createdByUserId: userId,
        })),
      );
    }

    let purchases = [];
    let supplierDue = 0;
    if (data.supplierId && stocked.length) {
      const { createPurchaseFromStockIn } =
        await import("@/services/supplier.service");
      let remainingPaid = Number(data.amountPaidNow || 0);
      if (!Number.isFinite(remainingPaid) || remainingPaid < 0) {
        remainingPaid = 0;
      }

      for (const v of stocked) {
        const unitCost = normalizeUnitCost(v.purchasePrice);
        const lineTotal = Number(v.stockQuantity) * unitCost;
        const payNow = Math.min(remainingPaid, lineTotal);
        remainingPaid -= payNow;
        const purchase = await createPurchaseFromStockIn(shopId, userId, {
          supplierId: data.supplierId,
          productId: product._id,
          productVariantId: v._id,
          quantity: v.stockQuantity,
          unitCost,
          amountPaidNow: payNow,
          note: "Opening stock on create",
        });
        purchases.push(purchase);
        supplierDue += Math.max(
          0,
          Number(purchase.total) - Number(purchase.amountPaid || 0),
        );
      }
    }

    return { product, variants: createdVariants, purchases, supplierDue };
  } catch (err) {
    await Product.deleteOne({ _id: product._id });
    throw err;
  }
}

export async function getProductById(shopId, productId) {
  const product = await Product.findOne({ _id: productId, shopId })
    .populate("brandId", "name")
    .populate("categoryId", "name")
    .populate("supplierId", "name phone")
    .lean();
  if (!product) return null;
  let variants = await ProductVariant.find({
    shopId,
    productId,
  }).lean();

  // Backfill QR barcodes for older variants
  for (let i = 0; i < variants.length; i++) {
    if (!variants[i].barcode) {
      variants[i] = await ensureVariantBarcode(shopId, variants[i]);
    }
  }

  const remainingQty = variants.reduce((s, v) => s + (v.stockQuantity || 0), 0);
  const remainingCostValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0,
  );
  const remainingSaleValue = variants.reduce(
    (s, v) => s + (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
    0,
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
            $multiply: ["$quantity", { $ifNull: ["$purchaseUnitPrice", 0] }],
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
      costLayers: ensureCostLayers(v),
      stockCostValue: (v.stockQuantity || 0) * Number(v.purchasePrice || 0),
      stockSaleValue: (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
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
  if (data.supplierId !== undefined) {
    product.supplierId = data.supplierId || null;
  }
  if (data.hasColor !== undefined) product.hasColor = !!data.hasColor;
  if (data.hasSize !== undefined) product.hasSize = !!data.hasSize;
  if (data.showOnWebsite !== undefined) {
    product.showOnWebsite = !!data.showOnWebsite;
  }
  if (data.productType !== undefined) {
    product.productType = data.productType || null;
  }
  if (data.websiteCategoryId !== undefined) {
    product.websiteCategoryId = data.websiteCategoryId || null;
  }
  if (data.isNewArrival !== undefined) {
    product.isNewArrival = !!data.isNewArrival;
  }
  if (data.sizeChartId !== undefined) {
    product.sizeChartId = data.sizeChartId || null;
  }
  if (data.showSizeGuide !== undefined) {
    product.showSizeGuide = !!data.showSizeGuide;
  }
  if (data.onlineSalePrice !== undefined) {
    product.onlineSalePrice =
      data.onlineSalePrice != null && data.onlineSalePrice !== ""
        ? Number(data.onlineSalePrice)
        : null;
  }
  if (data.images !== undefined) {
    product.images = Array.isArray(data.images)
      ? data.images
          .map((u) => String(u).trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];
  }
  if (data.websiteSizes !== undefined) {
    product.websiteSizes = Array.isArray(data.websiteSizes)
      ? data.websiteSizes.map(String).filter(Boolean)
      : [];
  }
  if (data.websiteColors !== undefined) {
    product.websiteColors = normalizeWebsiteColors(data.websiteColors);
  }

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
          `Cannot remove ${variant.color || "-"} / ${variant.size || "-"} — already sold. Delete related sales first.`,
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
      (v) => !v.id || String(v.id).startsWith("new-"),
    ).length;
    if (remaining + incomingNew < 1) {
      throw new Error("Product must keep at least one variant");
    }
  }

  if (data.variants?.length) {
    for (const v of data.variants) {
      const isExisting =
        v.id &&
        !String(v.id).startsWith("new-") &&
        mongoose.Types.ObjectId.isValid(v.id);

      if (isExisting) {
        const variant = await ProductVariant.findOne({
          _id: v.id,
          shopId,
          productId: product._id,
        });
        if (!variant) continue;

        if (v.defaultSalePrice !== undefined) {
          variant.defaultSalePrice = v.defaultSalePrice;
        }
        if (v.isActive !== undefined) variant.isActive = v.isActive;
        if (!variant.barcode) {
          variant.barcode = await uniqueBarcode(shopId);
        }

        if (v.purchasePrice !== undefined) {
          variant.purchasePrice = v.purchasePrice;
        }

        if (v.stockQuantity !== undefined) {
          const nextQty = Number(v.stockQuantity);
          const diff = nextQty - variant.stockQuantity;
          if (diff !== 0) {
            const cost = normalizeUnitCost(
              v.purchasePrice !== undefined
                ? v.purchasePrice
                : variant.purchasePrice,
            );
            // Absolute set from product edit — rebuild as one cost layer
            applyLayersToVariant(
              variant,
              nextQty > 0 ? [{ quantity: nextQty, unitCost: cost }] : [],
            );
            await StockMovement.create({
              shopId,
              productVariantId: variant._id,
              movementType: "ADJUSTMENT",
              quantity: Math.abs(diff),
              note: diff > 0 ? `Stock set +${diff}` : `Stock set ${diff}`,
              createdByUserId: userId,
            });
          } else if (v.purchasePrice !== undefined) {
            // Same qty, cost changed — keep qty, update single-layer cost
            const layers = ensureCostLayers(variant);
            if (layers.length === 1) {
              applyLayersToVariant(variant, [
                {
                  quantity: layers[0].quantity,
                  unitCost: normalizeUnitCost(v.purchasePrice),
                },
              ]);
            } else {
              variant.purchasePrice = normalizeUnitCost(v.purchasePrice);
            }
          }
        } else if (v.purchasePrice !== undefined) {
          const layers = ensureCostLayers(variant);
          if (layers.length <= 1) {
            applyLayersToVariant(
              variant,
              layers.length === 1
                ? [
                    {
                      quantity: layers[0].quantity,
                      unitCost: normalizeUnitCost(v.purchasePrice),
                    },
                  ]
                : [],
            );
          } else {
            variant.purchasePrice = normalizeUnitCost(v.purchasePrice);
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
          `Variant already exists: ${color || "-"} / ${size || "-"}`,
        );
      }

      const openQty = v.stockQuantity ?? 0;
      const openCost = v.purchasePrice ?? product.defaultPurchasePrice ?? 0;
      const created = await ProductVariant.create({
        shopId,
        productId: product._id,
        color: color || null,
        size: size || null,
        barcode: v.barcode || (await uniqueBarcode(shopId)),
        stockQuantity: openQty,
        purchasePrice: openCost,
        costLayers:
          openQty > 0
            ? [
                {
                  quantity: openQty,
                  unitCost: normalizeUnitCost(openCost),
                },
              ]
            : [],
        defaultSalePrice: v.defaultSalePrice ?? product.defaultSalePrice ?? 0,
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
      "Cannot delete product that was sold. Delete related sales first or keep the product.",
    );
  }

  const variants = await ProductVariant.find({ shopId, productId }).select(
    "_id",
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
      0,
    );
    const stockSaleValue = vs.reduce(
      (s, v) => s + (v.stockQuantity || 0) * Number(v.defaultSalePrice || 0),
      0,
    );
    const avgPurchasePrice =
      totalStock > 0
        ? Math.round((stockCostValue / totalStock) * 100) / 100
        : Number(p.defaultPurchasePrice || 0);
    return {
      ...p,
      variantCount: vs.length,
      totalStock,
      stockCostValue,
      stockSaleValue,
      avgPurchasePrice,
      variants: vs,
    };
  });
}

export async function findVariantByBarcode(shopId, barcode) {
  const code = String(barcode || "").trim();
  if (!code) return null;
  const v = await ProductVariant.findOne({
    shopId,
    barcode: code,
    isActive: true,
  }).lean();
  if (!v) return null;
  const p = await Product.findOne({ _id: v.productId, shopId, isActive: true })
    .populate("brandId", "name")
    .lean();
  if (!p) return null;
  return {
    ...v,
    productName: p.productName,
    articleNo: p.articleNo,
    brandName: p.brandId?.name || null,
    hasColor: p.hasColor,
    hasSize: p.hasSize,
  };
}

export async function searchVariants(shopId, filters = {}) {
  if (filters.barcode) {
    const one = await findVariantByBarcode(shopId, filters.barcode);
    return one ? [one] : [];
  }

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

  const variants = await ProductVariant.find(variantQuery).lean();
  const productMap = Object.fromEntries(
    products.map((p) => [String(p._id), p]),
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

export async function stockIn(
  shopId,
  userId,
  {
    productVariantId,
    quantity,
    note,
    action = "add",
    purchasePrice,
    supplierId,
    amountPaidNow,
  },
) {
  const existing = await ProductVariant.findOne({
    _id: productVariantId,
    shopId,
  });
  if (!existing) throw new Error("Variant not found");

  const hasCost =
    purchasePrice != null &&
    purchasePrice !== "" &&
    Number.isFinite(Number(purchasePrice));

  // Rebuild remaining stock as one cost group (fix wrong avg like 810.27 → 800)
  if (action === "setCost") {
    if (!hasCost) throw new Error("Cost is required");
    const stockQty = existing.stockQuantity || 0;
    const unitCost = normalizeUnitCost(purchasePrice);
    applyLayersToVariant(
      existing,
      stockQty > 0 ? [{ quantity: stockQty, unitCost }] : [],
    );
    if (stockQty === 0) {
      existing.purchasePrice = unitCost;
    }
    // Keep product default in sync for list pages that still read it
    await Product.updateOne(
      { _id: existing.productId, shopId },
      { $set: { defaultPurchasePrice: unitCost } },
    );
    await existing.save();
    await StockMovement.create({
      shopId,
      productVariantId,
      movementType: "ADJUSTMENT",
      quantity: 0,
      note: note || `Cost set to ${unitCost} for ${stockQty} pcs`,
      createdByUserId: userId,
    });
    return { variant: existing };
  }

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty < 1) {
    throw new Error("Quantity must be at least 1");
  }

  const isRemove = action === "remove";
  let layers = ensureCostLayers(existing);

  if (isRemove) {
    if ((existing.stockQuantity || 0) < qty) {
      throw new Error(
        `Not enough stock to remove (current: ${existing.stockQuantity || 0})`,
      );
    }

    // Inventory remove without cost = LIFO (undo latest purchase first)
    const { layers: nextLayers, removedCost } = removeFromCostLayers(
      layers,
      qty,
      hasCost ? Number(purchasePrice) : null,
      { order: "lifo" },
    );
    applyLayersToVariant(existing, nextLayers);
    await existing.save();

    await StockMovement.create({
      shopId,
      productVariantId,
      movementType: "ADJUSTMENT",
      quantity: -qty,
      note:
        note ||
        `Stock out @ ${removedCost}${
          nextLayers.length
            ? ` · left: ${nextLayers
                .map((l) => `${l.quantity}@${l.unitCost}`)
                .join(", ")}`
            : ""
        }`,
      createdByUserId: userId,
    });
    return { variant: existing };
  }

  const unitCost = hasCost
    ? Number(purchasePrice)
    : Number(existing.purchasePrice || 0);
  layers = addToCostLayers(layers, qty, unitCost);
  applyLayersToVariant(existing, layers);
  await existing.save();

  await StockMovement.create({
    shopId,
    productVariantId,
    movementType: "STOCK_IN",
    quantity: qty,
    note:
      note ||
      `Stock in @ ${normalizeUnitCost(unitCost)} · ${layers
        .map((l) => `${l.quantity}@${l.unitCost}`)
        .join(", ")}`,
    createdByUserId: userId,
  });

  let purchase = null;
  if (supplierId) {
    const { createPurchaseFromStockIn } =
      await import("@/services/supplier.service");
    purchase = await createPurchaseFromStockIn(shopId, userId, {
      supplierId,
      productId: existing.productId,
      productVariantId,
      quantity: qty,
      unitCost: normalizeUnitCost(unitCost),
      amountPaidNow:
        amountPaidNow == null || amountPaidNow === ""
          ? 0
          : Number(amountPaidNow),
      note: note || "",
    });
  }

  return { variant: existing, purchase };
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
    { upsert: true, new: true },
  );
}

export async function ensureCategory(shopId, name) {
  return Category.findOneAndUpdate(
    { shopId, name },
    { shopId, name },
    { upsert: true, new: true },
  );
}
