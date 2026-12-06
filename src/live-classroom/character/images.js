const images = new Map();

export function loadImage(source) {
  if (!images.has(source)) {
    const picture = new Image();
    picture.src = source;
    const ready = picture.decode().then(() => picture).catch(error => {
      images.delete(source);
      throw error;
    });
    // Uploaded backgrounds can change repeatedly in one meeting.
    if (images.size >= 48) images.delete(images.keys().next().value);
    images.set(source, ready);
  }
  return images.get(source);
}
