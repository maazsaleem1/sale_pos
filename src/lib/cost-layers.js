function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function normalizeUnitCost(cost) {
  return round2(cost);
}

/** Normalize / seed layers from current stock if missing. */
export function ensureCostLayers(variant) {
  const stock = Number(variant.stockQuantity || 0);
  let layers = Array.isArray(variant.costLayers)
    ? variant.costLayers
        .map((l) => ({
          quantity: Number(l.quantity || 0),
          unitCost: normalizeUnitCost(l.unitCost),
        }))
        .filter((l) => l.quantity > 0)
    : [];

  const layerQty = layers.reduce((s, l) => s + l.quantity, 0);

  if (stock <= 0) return [];

  if (layers.length === 0 || layerQty === 0) {
    return [
      {
        quantity: stock,
        unitCost: normalizeUnitCost(variant.purchasePrice),
      },
    ];
  }

  // Layers out of sync with stock — rebuild as one layer at avg/current cost
  if (layerQty !== stock) {
    return [
      {
        quantity: stock,
        unitCost: normalizeUnitCost(variant.purchasePrice),
      },
    ];
  }

  return layers;
}

export function averageFromLayers(layers, fallback = 0) {
  const qty = layers.reduce((s, l) => s + l.quantity, 0);
  if (qty <= 0) return normalizeUnitCost(fallback);
  const value = layers.reduce((s, l) => s + l.quantity * l.unitCost, 0);
  return round2(value / qty);
}

export function formatLayersHint(layers) {
  if (!layers?.length) return "no cost groups";
  return layers.map((l) => `${l.quantity} pcs @ ${l.unitCost}`).join(", ");
}

export function addToCostLayers(layers, qty, unitCost) {
  const cost = normalizeUnitCost(unitCost);
  const next = layers.map((l) => ({
    quantity: l.quantity,
    unitCost: normalizeUnitCost(l.unitCost),
  }));
  const idx = next.findIndex((l) => l.unitCost === cost);
  if (idx >= 0) next[idx].quantity += qty;
  else next.push({ quantity: qty, unitCost: cost });
  return next.filter((l) => l.quantity > 0);
}

/**
 * Remove qty from layers.
 * - If unitCost provided: only from that exact purchase cost
 * - Else: fifo (oldest first) or lifo (newest first)
 */
export function removeFromCostLayers(
  layers,
  qty,
  unitCost = null,
  { order = "fifo" } = {},
) {
  const next = layers.map((l) => ({
    quantity: l.quantity,
    unitCost: normalizeUnitCost(l.unitCost),
  }));
  let remaining = qty;
  let removedValue = 0;
  let removedQty = 0;

  if (unitCost != null && unitCost !== "") {
    const cost = normalizeUnitCost(unitCost);
    const idx = next.findIndex((l) => l.unitCost === cost);
    if (idx < 0 || next[idx].quantity < qty) {
      const have = idx >= 0 ? next[idx].quantity : 0;
      throw new Error(
        `No ${qty} pcs at cost ${cost} (have ${have}). Available: ${formatLayersHint(next)}. Tap the correct cost chip (e.g. 850), not the average.`,
      );
    }
    next[idx].quantity -= qty;
    removedValue = qty * cost;
    removedQty = qty;
  } else {
    const walk = order === "lifo" ? [...next].reverse() : next;
    for (const layer of walk) {
      if (remaining <= 0) break;
      const take = Math.min(layer.quantity, remaining);
      layer.quantity -= take;
      removedValue += take * layer.unitCost;
      removedQty += take;
      remaining -= take;
    }
    if (remaining > 0) {
      throw new Error("Not enough stock in cost layers");
    }
  }

  return {
    layers: next.filter((l) => l.quantity > 0),
    removedCost: removedQty > 0 ? round2(removedValue / removedQty) : 0,
  };
}

export function applyLayersToVariant(variant, layers) {
  const clean = layers.filter((l) => l.quantity > 0);
  variant.costLayers = clean;
  variant.stockQuantity = clean.reduce((s, l) => s + l.quantity, 0);
  if (clean.length > 0) {
    variant.purchasePrice = averageFromLayers(clean, variant.purchasePrice);
  }
  // Nested array can fail to persist without this on some Mongoose versions
  if (typeof variant.markModified === "function") {
    variant.markModified("costLayers");
  }
  return variant;
}
