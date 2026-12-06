const key = 'mayne-live-classroom-character-background';

export function loadCharacterBackground() {
  try {
    const value = localStorage.getItem(key);
    return value?.startsWith('data:image/jpeg;base64,') ? value : null;
  } catch { return null; }
}

export async function saveCharacterBackground(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 12 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#142238';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const value = canvas.toDataURL('image/jpeg', .86);
    try { localStorage.setItem(key, value); } catch {}
    return value;
  } finally { image.close(); }
}
