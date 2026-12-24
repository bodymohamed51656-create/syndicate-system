const DEFAULT_MAX_DIMENSION = 1280;
const DEFAULT_QUALITY = 0.72;
const DEFAULT_MAX_BYTES = 180 * 1024;
const MIN_QUALITY = 0.35;

function dataUrlByteSize(dataUrl) {
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("تعذر قراءة الصورة المختارة."));
    };
    img.src = url;
  });
}

function getScaledDimensions(width, height, maxDimension) {
  if (!width || !height) return { width: maxDimension, height: maxDimension };
  const largest = Math.max(width, height);
  if (largest <= maxDimension) return { width, height };
  const ratio = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Compresses an image file on the client using Canvas to keep Spark RTDB storage lean.
 * Returns { dataUrl, base64, mimeType: "image/jpeg", sizeKb }.
 */
export async function compressImageFile(
  file,
  {
    maxDimension = DEFAULT_MAX_DIMENSION,
    quality = DEFAULT_QUALITY,
    maxBytes = DEFAULT_MAX_BYTES,
  } = {}
) {
  let source = null;
  let origWidth = 0;
  let origHeight = 0;
  let cleanupBitmap = null;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      origWidth = bitmap.width;
      origHeight = bitmap.height;
      cleanupBitmap = () => bitmap.close?.();
    } catch {
      source = null;
    }
  }

  if (!source) {
    const img = await loadImageElement(file);
    source = img;
    origWidth = img.naturalWidth || img.width;
    origHeight = img.naturalHeight || img.height;
  }

  try {
    let targetMax = maxDimension;
    let currentQuality = quality;
    let dataUrl = "";

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("تعذر تهيئة معالج الصور في المتصفح.");

    // First resize pass, then step down quality and dimensions if still over maxBytes.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { width, height } = getScaledDimensions(origWidth, origHeight, targetMax);
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);

      dataUrl = canvas.toDataURL("image/jpeg", currentQuality);
      if (dataUrlByteSize(dataUrl) <= maxBytes) break;

      if (currentQuality > MIN_QUALITY) {
        currentQuality = Math.max(MIN_QUALITY, Number((currentQuality - 0.12).toFixed(2)));
      } else {
        targetMax = Math.max(640, Math.round(targetMax * 0.8));
      }
    }

    const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    const bytes = dataUrlByteSize(dataUrl);

    return {
      dataUrl,
      base64,
      mimeType: "image/jpeg",
      sizeKb: Math.max(1, Math.round(bytes / 1024)),
    };
  } finally {
    if (cleanupBitmap) cleanupBitmap();
  }
}

/**
 * Optionally uploads a file to Cloudinary (unsigned preset) when configured via env vars.
 * Returns { url, storageType: "cloudinary" } or null when Cloudinary is not configured.
 */
export async function uploadToCloudinaryIfConfigured(file) {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloudName || !uploadPreset || !file) return null;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error("تعذر رفع الملف إلى التخزين السحابي (Cloudinary).");
  }

  const data = await res.json();
  if (!data?.secure_url) {
    throw new Error("لم يتم استلام رابط الملف من التخزين السحابي.");
  }

  return {
    url: data.secure_url,
    storageType: "cloudinary",
  };
}
