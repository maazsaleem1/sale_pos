import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Attach a Size Charts admin guide to this product for website PDP.
 */
export function SizeGuideField({ sizeChartId, showSizeGuide, onChange, t }) {
  const [charts, setCharts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/size-charts");
        const data = await res.json();
        if (!cancelled && res.ok) setCharts(data.charts || []);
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

  const selected = charts.find(
    (c) => String(c._id || c.id) === String(sizeChartId || ""),
  );

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>{t("productSizeGuide")}</Label>
        <p className="text-xs text-muted-foreground">
          {t("productSizeGuideHint")}
        </p>
        <Select
          value={sizeChartId ? String(sizeChartId) : "__none"}
          onValueChange={(v) =>
            onChange({
              sizeChartId: v === "__none" ? "" : v,
            })
          }
          disabled={loading}
        >
          <SelectTrigger className="w-full">
            <SelectValue>{selected?.name || t("noSizeGuide")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">{t("noSizeGuide")}</SelectItem>
            {charts.map((c) => (
              <SelectItem
                key={String(c._id || c.id)}
                value={String(c._id || c.id)}
              >
                {c.name}
                {c.categoryLabel ? ` · ${c.categoryLabel}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {sizeChartId ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
          <div>
            <p className="text-sm font-medium">{t("showSizeGuide")}</p>
            <p className="text-xs text-muted-foreground">
              {t("showSizeGuideHint")}
            </p>
          </div>
          <Switch
            checked={showSizeGuide !== false}
            onCheckedChange={(checked) =>
              onChange({ showSizeGuide: !!checked })
            }
          />
        </div>
      ) : null}
    </div>
  );
}
