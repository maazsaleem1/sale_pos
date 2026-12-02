const CLOUDINARY_CONFIG = {
  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET,
  folder:
    process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER || "retail-shop/products",
};

export function isCloudinaryConfigured() {
  return Boolean(
    CLOUDINARY_CONFIG.cloudName && CLOUDINARY_CONFIG.uploadPreset,
  );
}

/**
 * Upload image to Cloudinary (unsigned preset).
 * @param {File} file
 * @param {string} [folder]
 * @returns {Promise<string>} secure_url
 */
export async function uploadImageToCloudinary(
  file,
  folder = CLOUDINARY_CONFIG.folder,
) {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary is not configured. Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET.",
    );
  }
  if (!file) throw new Error("No file selected");
  if (!file.type?.startsWith("image/")) {
    throw new Error("Please select a valid image");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Max image size is 10MB");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);
  if (folder) formData.append("folder", folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || "Failed to upload image");
  }

  const data = await response.json();
  if (!data.secure_url) throw new Error("Cloudinary did not return a URL");
  return data.secure_url;
}
