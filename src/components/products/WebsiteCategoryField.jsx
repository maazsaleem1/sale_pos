import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

/**
 * Pick leaf/group from website menu tree + New Arrival toggle.
 */
export function WebsiteCategoryField({
  websiteCategoryId,
  isNewArrival,
  onChange,
  t,
}) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/website-categories?select=1");
        const data = await res.json();
        if (!cancelled && res.ok) {
          setOptions(data.categories || []);
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = options.find(
    (o) => o.id === String(websiteCategoryId || ""),
  );

  function onSelect(v) {
    if (v === "__none") {
      onChange({
        websiteCategoryId: "",
        sizeChart: null,
      });
      return;
    }
    const opt = options.find((o) => o.id === v);
    const chart = opt?.sizeChart || "alpha";
    onChange({
      websiteCategoryId: v,
      sizeChart: chart,
      // Legacy productType: waist chart → Pants; else leaf name for chips
      productType: chart === "waist" ? "Pants" : opt?.name || "Tshirt",
      websiteSizes: [],
    });
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>{t("websiteMenuCategory")}</Label>
        <p className="text-xs text-muted-foreground">
          {t("websiteMenuCategoryHint")}
        </p>
        <Select
          value={websiteCategoryId ? String(websiteCategoryId) : "__none"}
          onValueChange={onSelect}
          disabled={loading}
        >
          <SelectTrigger className="w-full">
            <SelectValue>
              {selected?.pathLabel || t("websiteMenuNone")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">{t("websiteMenuNone")}</SelectItem>
            {options.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.pathLabel}
                {o.isLeaf ? "" : ` (${t("websiteMenuGroup")})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div>
          <p className="text-sm font-medium">{t("isNewArrival")}</p>
          <p className="text-xs text-muted-foreground">
            {t("isNewArrivalHint")}
          </p>
        </div>
        <Switch
          checked={!!isNewArrival}
          onCheckedChange={(checked) => onChange({ isNewArrival: !!checked })}
        />
      </div>
    </div>
  );
}
