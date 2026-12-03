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
