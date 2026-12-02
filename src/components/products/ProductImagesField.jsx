import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";

const MAX_IMAGES = 4;

/**
 * Product gallery: Cloudinary file upload + optional URL paste.
 * Stores only HTTPS URLs in parent state (MongoDB images[]).
 */
export function ProductImagesField({
  images = [],
  onChange,
  t,
  max = MAX_IMAGES,
}) {
  const fileRef = useRef(null);
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const cloudinaryReady = isCloudinaryConfigured();

  function addUrl(url) {
    const next = String(url || "").trim();
    if (!next) return;
    if (images.includes(next)) {
      toast.error(t("imageAlreadyAdded"));
      return;
    }
    if (images.length >= max) {
      toast.error(t("maxImagesReached", { max }));
      return;
    }
    onChange([...images, next]);
  }

  function removeUrl(url) {
    onChange(images.filter((u) => u !== url));
  }

  async function onFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (images.length >= max) {
      return toast.error(t("maxImagesReached", { max }));
    }
    setUploading(true);
    try {
      const secureUrl = await uploadImageToCloudinary(file);
      addUrl(secureUrl);
      toast.success(t("imageUploaded"));
    } catch (err) {
      toast.error(err.message || t("imageUploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  function onAddUrlClick() {
    addUrl(urlInput);
    setUrlInput("");
  }

  return (
    <div className="space-y-2">
      <Label>{t("productImages")}</Label>
      <p className="text-xs text-muted-foreground">{t("productImagesHint")}</p>

      <div className="flex flex-wrap gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onFileChange}
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploading || images.length >= max || !cloudinaryReady}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? t("uploadingImage") : t("uploadImage")}
        </Button>
        {!cloudinaryReady ? (
          <span className="self-center text-xs text-amber-700">
            {t("cloudinaryNotConfigured")}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          className="min-w-[220px] flex-1"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://..."
          disabled={images.length >= max}
        />
        <Button
          type="button"
          variant="outline"
          onClick={onAddUrlClick}
          disabled={images.length >= max}
        >
          {t("addImage")}
        </Button>
      </div>

      {images.length ? (
        <ul className="space-y-2">
          {images.map((url, index) => (
            <li
              key={url}
              className="flex items-start gap-3 rounded-lg border border-border p-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt=""
                className="h-14 w-14 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium">
                  {index === 0 ? t("mainImage") : t("galleryImage", { n: index + 1 })}
                </p>
                <p className="truncate text-xs text-muted-foreground">{url}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-7 px-2 text-rose-600"
                  onClick={() => removeUrl(url)}
                >
                  {t("remove")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{t("noImagesYet")}</p>
      )}
    </div>
  );
}
