import { CHOICES, portraitHTML } from '../../../assets/leadership-characters.js';

export const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const imageLimit = 16 * 1024 * 1024;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const portraitDefaults = {
  style: 'illustrated',
  skin: CHOICES.skin[2],
  hairstyle: 'Short',
  hair: CHOICES.hair[0],
  clothing: 'Blazer',
  outfit: CHOICES.outfit[0],
  accessories: 'None',
  beard: 'None',
};

export const portraitOptions = [
  { field: 'style', label: 'Drawing style', values: [['illustrated', 'Illustrated'], ['three-d', 'Shaded']] },
  { field: 'skin', label: 'Skin tone', values: [
    'Porcelain', 'Sand', 'Warm tan', 'Copper', 'Chestnut', 'Deep brown',
  ].map((label, i) => [CHOICES.skin[i], label]) },
  { field: 'hairstyle', label: 'Hairstyle', values: CHOICES.hairstyle.map(value => [value, value]) },
  { field: 'hair', label: 'Hair color', values: [
    'Espresso', 'Brown', 'Auburn', 'Honey brown', 'Blond', 'Black', 'Silver',
  ].map((label, i) => [CHOICES.hair[i], label]) },
  { field: 'clothing', label: 'Clothing', values: ['Blazer', 'Polo', 'Uniform'].map(value => [value, value]) },
  { field: 'outfit', label: 'Clothing color', values: [
    'Blue', 'Teal', 'Olive', 'Rose', 'Plum', 'Slate', 'Gold',
  ].map((label, i) => [CHOICES.outfit[i], label]) },
  { field: 'accessories', label: 'Accessories', values: CHOICES.accessories.map(value => [value, value]) },
  { field: 'beard', label: 'Facial hair', values: CHOICES.beard.map(value => [value, value]) },
];

export const uploadPoints = [[.38, .34], [.62, .34], [.50, .51]];
export const drawnPoints = [[116 / 270, 135 / 300], [155 / 270, 135 / 300], [136 / 270, 174 / 300]];

export function portraitSource(appearance) {
  const { style, ...choices } = appearance;
  const art = portraitHTML({ id: 'live-classroom-portrait', style, appearance: choices }, 'neutral', { background: false });
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art);
}

export function portraitRig(points, artwork) {
  const [left, right, mouth] = points;
  const down = mouth[1] - (left[1] + right[1]) / 2;
  const across = right[0] - left[0];
  if (across < .025 || down < .022) {
    throw new Error('Place the left and right markers on the eyes and the mouth marker below them.');
  }
  const x = (left[0] + right[0]) / 2;
  const centerY = (left[1] + right[1] + mouth[1]) / 3;
  const eyes = [left, right].map(([px, py]) => [
    px, py, clamp(across * .28, .009, .15), clamp(down * .19, .009, .082),
  ]);
  const brow = ([px, py]) => [px, clamp(py - down * .57, .014, .98), across * .48, down * .30];
  return {
    top: artwork.top, bottom: artwork.bottom,
    faceTop: clamp(Math.min(left[1], right[1]) - down * 2, 0, .94),
    head: [x, centerY, clamp(across * 2.2, .075, .76), clamp(mouth[1] + down * .96, .085, .99)],
    eyes, brows: [brow(left), brow(right)],
    mouth: [...mouth, clamp(across * .43, .015, .22), clamp(down * .50, .013, .13)],
    mouthArch: 0, style: 3,
  };
}

function bounds(context, width, height) {
  const pixels = context.getImageData(0, 0, width, height).data;
  let top = height;
  let bottom = -1;
  for (let offset = 3; offset < pixels.length; offset += 4) {
    if (pixels[offset] < 28) continue;
    const row = Math.floor((offset - 3) / (width * 4));
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
  }
  if (bottom - top < 20) throw new Error('Choose an image with a visible portrait.');
  return { top: Math.max(0, top / height - .018), bottom: Math.min(1, (bottom + 1) / height + .018) };
}

function encodeCanvas(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(image => {
    if (image) resolve(image);
    else reject(new Error('The browser could not save this image.'));
  }, 'image/png'));
}

async function makeArtwork(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, width, height);
  const frame = bounds(context, width, height);
  return { image: await encodeCanvas(canvas), width, height, ...frame };
}

export async function drawCustomArtwork(appearance) {
  const image = new Image();
  image.src = portraitSource(appearance);
  await image.decode();
  return makeArtwork(image, 720, 800);
}

export async function prepareCustomArtwork(file) {
  if (!imageTypes.includes(file?.type) || !file.size || file.size > imageLimit) {
    throw new Error('Choose a PNG, JPG, or WebP image up to 16 MB.');
  }
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be opened.');
  });
  try {
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    const width = Math.round(image.width * scale);
    const height = Math.round(image.height * scale);
    if (width < 48 || height < 48) throw new Error('Choose an image at least 48 pixels wide and tall.');
    return await makeArtwork(image, width, height);
  } finally { image.close(); }
}
