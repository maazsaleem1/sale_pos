import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PRODUCT_TYPES,
  productTypeSelectValue,
  normalizeCustomProductTypeName,
  isPresetProductType,
  getProductTypeLabel,
} from "@/lib/product-types";

/**
 * Product type dropdown. "Other" → text field for custom name (shown on website).
 */
export function ProductTypeField({
  productType,
  onChange,
  t,
  required = false,
}) {
  const selectValue = productTypeSelectValue(productType);
  const isOther = selectValue === "Other";
  const customName = isOther
    ? isPresetProductType(productType) || !productType
      ? ""
      : String(productType)
    : "";

  function onSelect(v) {
    if (v === "Other") {
      onChange({ productType: "", websiteSizes: [] });
      return;
    }
    onChange({ productType: v, websiteSizes: [] });
  }

  function onCustomName(raw) {
    const name = normalizeCustomProductTypeName(raw);
    onChange({ productType: name, websiteSizes: [] });
  }

  return (
    <div className="space-y-2">
      <Label>
        {t("productType")}
        {required ? <span className="text-rose-500"> *</span> : null}
      </Label>
      <Select value={selectValue} onValueChange={onSelect}>
        <SelectTrigger className="w-full">
          <SelectValue>
            {selectValue === "Other"
              ? t("productTypeOther")
              : getProductTypeLabel(productType) || t("productType")}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {PRODUCT_TYPES.map((pt) => (
            <SelectItem key={pt.value} value={pt.value}>
              {pt.value === "Other" ? t("productTypeOther") : pt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {isOther ? (
        <div className="space-y-1">
          <Label className="text-xs">{t("productTypeCustom")}</Label>
          <Input
            value={customName}
            onChange={(e) => onCustomName(e.target.value)}
            placeholder={t("productTypeCustomPlaceholder")}
            maxLength={40}
            required={required}
          />
          <p className="text-xs text-muted-foreground">
            {t("productTypeCustomHint")}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("productTypeHint")}</p>
      )}
    </div>
  );
}
