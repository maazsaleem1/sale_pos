import { Label } from "@/components/ui/label";
import {
  getSizeChoicesForChart,
  getSizeChoicesForProductType,
} from "@/lib/product-types";

/**
 * Admin clicks which sizes are available on the website.
 * Size list is dynamic by product type (S–XXL vs 28–44 for pants).
 */
export function WebsiteSizesField({
  value = [],
  onChange,
  t,
  disabled = false,
  productType = "Tshirt",
  sizeChart = null,
}) {
  const choices = sizeChart
    ? getSizeChoicesForChart(sizeChart)
    : getSizeChoicesForProductType(productType);
  const selected = new Set((value || []).map(String));

  function toggle(size) {
    if (disabled) return;
    const next = new Set(selected);
    if (next.has(size)) next.delete(size);
    else next.add(size);
    onChange(choices.filter((s) => next.has(s)));
  }

  return (
    <div className="space-y-2">
      <Label>{t("websiteSizes")}</Label>
      <p className="text-xs text-muted-foreground">
        {t("websiteSizesHint")}{" "}
        {productType ? t("websiteSizesForType", { type: productType }) : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {choices.map((size) => {
          const on = selected.has(size);
          return (
            <button
              key={size}
              type="button"
              disabled={disabled}
              onClick={() => toggle(size)}
              className={
                on
                  ? "min-w-12 rounded-md border border-emerald-600 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900"
                  : "min-w-12 rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground line-through opacity-70"
              }
              title={on ? t("websiteSizeOn") : t("websiteSizeOff")}
            >
              {size}
            </button>
          );
        })}
      </div>
      {selected.size === 0 ? (
        <p className="text-xs text-amber-700">{t("websiteSizesNone")}</p>
      ) : null}
    </div>
  );
}
