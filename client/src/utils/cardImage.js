import { CARD_HEIGHT, CARD_WIDTH } from '../components/PetCard.jsx';

/**
 * Renders the card DOM node to a PNG data URL at exactly 1000×1500.
 * html-to-image is loaded on demand so it isn't in the main bundle.
 */
export async function renderCardPng(node) {
  const { toPng } = await import('html-to-image');
  await document.fonts.ready; // the pixel fonts must be loaded before they can be embedded
  return toPng(node, { width: CARD_WIDTH, height: CARD_HEIGHT, pixelRatio: 1, cacheBust: true });
}

export function cardFileName(petName) {
  const slug = petName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet';
  return `devpet-${slug}.png`;
}

/** Saves a data URL as a file via a temporary <a download>. */
export function downloadDataUrl(dataUrl, fileName) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}

/** A File for the Web Share API, or null when the browser can't share files. */
export async function shareableFile(dataUrl, fileName) {
  if (!navigator.canShare) return null;
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], fileName, { type: 'image/png' });
  return navigator.canShare({ files: [file] }) ? file : null;
}
