import { Label } from "@/components/ui/label";

const WEBSITE_SIZE_CHOICES = ["S", "M", "L", "XL", "XXL"];

/**
 * Admin clicks which sizes are available on the website.
 * No stock/piece counts — selected = available online.
 */
export function WebsiteSizesField({
  value = [],
  onChange,
  t,
  disabled = false,
}) {
  const selected = new Set((value || []).map(String));

  function toggle(size) {
    if (disabled) return;
    const next = new Set(selected);
    if (next.has(size)) next.delete(size);
    else next.add(size);
    onChange(
      WEBSITE_SIZE_CHOICES.filter((s) => next.has(s)),
    );
  }

  return (
    <div className="space-y-2">
      <Label>{t("websiteSizes")}</Label>
      <p className="text-xs text-muted-foreground">{t("websiteSizesHint")}</p>
      <div className="flex flex-wrap gap-2">
        {WEBSITE_SIZE_CHOICES.map((size) => {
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

export { WEBSITE_SIZE_CHOICES };
