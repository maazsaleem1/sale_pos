/** Clothing product types for website filter + dynamic size charts */

export const PRODUCT_TYPES = [
  { value: "Tshirt", label: "T-Shirt", sizeChart: "alpha" },
  { value: "Shirt", label: "Shirt", sizeChart: "alpha" },
  { value: "Hoodie", label: "Hoodie", sizeChart: "alpha" },
  { value: "Jacket", label: "Jacket", sizeChart: "alpha" },
  { value: "Trouser", label: "Trouser", sizeChart: "alpha" },
  { value: "Pants", label: "Pants", sizeChart: "waist" },
  { value: "Jeans", label: "Jeans", sizeChart: "waist" },
  { value: "Shorts", label: "Shorts", sizeChart: "waist" },
  { value: "Other", label: "Other (write your own)", sizeChart: "alpha" },
];

/** Presets only (excluding Other) — custom names are stored as productType directly */
export const PRESET_PRODUCT_TYPES = PRODUCT_TYPES.filter(
  (t) => t.value !== "Other",
);

export const PRODUCT_TYPE_VALUES = PRODUCT_TYPES.map((t) => t.value);

const ALPHA_SIZES = ["S", "M", "L", "XL", "XXL", "XXXL"];
const WAIST_SIZES = ["28", "30", "32", "34", "36", "38", "40", "42", "44"];

export function getSizeChoicesForChart(sizeChart) {
  return sizeChart === "waist" ? [...WAIST_SIZES] : [...ALPHA_SIZES];
}

export function getSizeChoicesForProductType(productType) {
  const meta = PRODUCT_TYPES.find((t) => t.value === productType);
  if (!meta) return [...ALPHA_SIZES]; // custom types → S–XXL
  return getSizeChoicesForChart(meta.sizeChart);
}

export function getProductTypeLabel(productType) {
  if (!productType) return null;
  const meta = PRESET_PRODUCT_TYPES.find((t) => t.value === productType);
  return meta?.label || String(productType);
}

export function isPresetProductType(value) {
  return PRESET_PRODUCT_TYPES.some((t) => t.value === String(value));
}

/** Dropdown value: preset key or "Other" when custom / typing custom name */
export function productTypeSelectValue(storedType) {
  // Empty string = user chose Other and has not typed a name yet
  if (storedType === "") return "Other";
  if (!storedType) return "Tshirt";
  if (isPresetProductType(storedType)) return storedType;
  return "Other";
}

export function normalizeCustomProductTypeName(raw) {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
}

/** Measurement-guide table presets (POS Size charts) — not the same as size buttons */
export const SIZE_GUIDE_TEMPLATES = {
  bottoms: {
    key: "bottoms",
    columns: ["Size", "Waist", "Length", "Thigh", "Bottom"],
    rows: [
      { Size: "S", Waist: "28–30", Length: "39", Thigh: "12", Bottom: "9" },
      { Size: "M", Waist: "30–32", Length: "40", Thigh: "13", Bottom: "9.5" },
      { Size: "L", Waist: "32–34", Length: "41", Thigh: "14", Bottom: "10" },
      { Size: "XL", Waist: "34–36", Length: "42", Thigh: "15", Bottom: "10.5" },
    ],
  },
  tops: {
    key: "tops",
    columns: ["Size", "Chest", "Shoulder", "Length", "Sleeve"],
    rows: [
      { Size: "S", Chest: "38–40", Shoulder: "16", Length: "27", Sleeve: "8" },
      {
        Size: "M",
        Chest: "40–42",
        Shoulder: "17",
        Length: "28",
        Sleeve: "8.5",
      },
      { Size: "L", Chest: "42–44", Shoulder: "18", Length: "29", Sleeve: "9" },
      {
        Size: "XL",
        Chest: "44–46",
        Shoulder: "19",
        Length: "30",
        Sleeve: "9.5",
      },
    ],
  },
};

const BOTTOMS_TYPE_VALUES = new Set(["Trouser", "Pants", "Jeans", "Shorts"]);
const TOPS_TYPE_VALUES = new Set(["Tshirt", "Shirt", "Hoodie", "Jacket"]);

/** Resolve bottoms vs tops measurement template from product type / category label */
export function resolveSizeGuideTemplateKey(productTypeOrLabel) {
  const raw = String(productTypeOrLabel || "").trim();
  if (!raw) return "bottoms";

  if (BOTTOMS_TYPE_VALUES.has(raw)) return "bottoms";
  if (TOPS_TYPE_VALUES.has(raw)) return "tops";

  const s = raw.toLowerCase().replace(/[\s_\-/]+/g, "");
  if (
    /pant|jean|trouser|short|bottom|cargo|chino|pyjama|pajama|shalwar/.test(s)
  ) {
    return "bottoms";
  }
  if (
    /tshirt|tee|shirt|hoodie|jacket|polo|top|sleeve|sweater|sweatshirt|kurta|blouse/.test(
      s,
    )
  ) {
    return "tops";
  }

  const meta = PRODUCT_TYPES.find((t) => t.value === raw || t.label === raw);
  if (meta) {
    if (BOTTOMS_TYPE_VALUES.has(meta.value)) return "bottoms";
    if (TOPS_TYPE_VALUES.has(meta.value)) return "tops";
  }

  return "tops";
}

export function getSizeGuideTemplate(productTypeOrLabel) {
  const key = resolveSizeGuideTemplateKey(productTypeOrLabel);
  const tpl = SIZE_GUIDE_TEMPLATES[key] || SIZE_GUIDE_TEMPLATES.bottoms;
  return {
    key: tpl.key,
    columns: [...tpl.columns],
    rows: tpl.rows.map((r) => ({ ...r })),
  };
}
