import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";

const MAX_WEBSITE_COLORS = 8;

/** Common colour names → swatch hex (auto-fill when typing name) */
const COLOR_NAME_HEX = {
  white: "#ffffff",
  black: "#111111",
  red: "#e53935",
  maroon: "#800000",
  burgundy: "#6d1b2a",
  orange: "#ff7a00",
  yellow: "#fdd835",
  cream: "#fff8e7",
  beige: "#f5f0e1",
  green: "#43a047",
  olive: "#808000",
  blue: "#1e88e5",
  navy: "#0d2137",
  sky: "#87ceeb",
  purple: "#8e24aa",
  pink: "#ec407a",
  rose: "#e91e63",
  grey: "#9e9e9e",
  gray: "#9e9e9e",
  silver: "#c0c0c0",
  brown: "#6d4c41",
  khaki: "#c3b091",
  gold: "#d4af37",
  mustard: "#ffdb58",
  teal: "#008080",
  cyan: "#00bcd4",
  magenta: "#ff00ff",
  coral: "#ff7f50",
  peach: "#ffcba4",
  ivory: "#fffff0",
  offwhite: "#f8f8f0",
  "off white": "#f8f8f0",
  "light blue": "#add8e6",
  "dark blue": "#0d47a1",
  "light green": "#8bc34a",
  "dark green": "#1b5e20",
  "light grey": "#e0e0e0",
  "dark grey": "#424242",
  "light gray": "#e0e0e0",
  "dark gray": "#424242",
};

function hexFromColorName(raw) {
  const key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!key) return null;
  if (COLOR_NAME_HEX[key]) return COLOR_NAME_HEX[key];
  // "white shirt" → try first word
  const first = key.split(" ")[0];
  return COLOR_NAME_HEX[first] || null;
}

/**
 * Admin picks website colours + one image each.
 * Website: click colour swatch → show that colour's image.
 */
export function WebsiteColorsField({
  value = [],
  onChange,
  t,
  disabled = false,
}) {
  const fileRef = useRef(null);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#cccccc");
  const [pendingFile, setPendingFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const cloudinaryReady = isCloudinaryConfigured();
  const colors = Array.isArray(value) ? value : [];

  function onNameChange(nextName) {
    setName(nextName);
    const matched = hexFromColorName(nextName);
    if (matched) setHex(matched);
  }

  async function addColor() {
    if (disabled) return;
    const colorName = name.trim();
    if (!colorName) {
      return toast.error(t("websiteColorNameRequired"));
    }
    if (colors.length >= MAX_WEBSITE_COLORS) {
      return toast.error(t("websiteColorsMax", { max: MAX_WEBSITE_COLORS }));
    }
    if (
      colors.some((c) => c.name.toLowerCase() === colorName.toLowerCase())
    ) {
      return toast.error(t("websiteColorAlreadyAdded"));
    }
    if (!pendingFile && !cloudinaryReady) {
      return toast.error(t("websiteColorImageRequired"));
    }

    let imageUrl = "";
    if (pendingFile) {
      setUploading(true);
      try {
        imageUrl = await uploadImageToCloudinary(
          pendingFile,
          "retail-shop/products/colors",
        );
      } catch (err) {
        toast.error(err.message || t("imageUploadFailed"));
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    if (!imageUrl) {
      return toast.error(t("websiteColorImageRequired"));
    }

    onChange([
      ...colors,
      {
        name: colorName,
        hex: hex || "#cccccc",
        imageUrl,
      },
    ]);
    setName("");
    setHex("#cccccc");
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = "";
    toast.success(t("websiteColorAdded"));
  }

  function removeColor(colorName) {
    onChange(colors.filter((c) => c.name !== colorName));
  }

  return (
    <div className="space-y-3">
      <div>
        <Label>{t("websiteColors")}</Label>
        <p className="text-xs text-muted-foreground">{t("websiteColorsHint")}</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">{t("websiteColorName")}</Label>
          <Input
            value={name}
            disabled={disabled || uploading}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="White"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("websiteColorSwatch")}</Label>
          <Input
            type="color"
            value={hex}
            disabled={disabled || uploading}
            onChange={(e) => setHex(e.target.value)}
            className="h-9 w-full cursor-pointer p-1"
            title={hex}
          />
        </div>
        <div className="space-y-1 sm:col-span-2 lg:col-span-1">
          <Label className="text-xs">{t("websiteColorImage")}</Label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            disabled={disabled || uploading || !cloudinaryReady}
            className="block w-full text-xs"
            onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            disabled={disabled || uploading}
            onClick={addColor}
          >
            {uploading ? t("uploadingImage") : t("websiteColorAdd")}
          </Button>
        </div>
      </div>

      {colors.length ? (
        <ul className="space-y-2">
          {colors.map((c) => (
            <li
              key={c.name}
              className="flex items-center gap-3 rounded-lg border border-border p-2"
            >
              <span
                className="h-8 w-8 shrink-0 rounded-full border border-border"
                style={{ backgroundColor: c.hex || "#ccc" }}
                title={c.name}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.imageUrl}
                alt={c.name}
                className="h-14 w-14 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.imageUrl}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-rose-600"
                disabled={disabled}
                onClick={() => removeColor(c.name)}
              >
                {t("remove")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{t("websiteColorsNone")}</p>
      )}
    </div>
  );
}
