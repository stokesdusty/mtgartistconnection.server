import { MEDIA_BASE_URL } from '../config/media';

// Must match services/signatureExamples.ts in the webservice.
export const MAX_SIGNATURE_EXAMPLES = 8;
export const MAX_SIGNATURE_LABEL_LENGTH = 40;

export const SIGNATURE_LABEL_SUGGESTIONS = ['Regular', 'Shadow', 'Sketch', 'Doodle', 'Initials', 'Personalized'];

export const EMPTY_SIGNATURE_IMAGE = `${MEDIA_BASE_URL}/emptycardframe.jpg`;

export interface SignatureExample {
  id: string;
  imageUrl: string;
  label: string;
}

// Image preparation moved to imageUpload.ts; these names keep existing imports working.
export { fileToBase64, prepareUploadImage as prepareSignatureImage } from './imageUpload';

/** The ids in a new order after moving one example up or down. */
export function moveExample(examples: SignatureExample[], index: number, delta: -1 | 1): string[] {
  const ids = examples.map((e) => e.id);
  const target = index + delta;
  if (target < 0 || target >= ids.length) return ids;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  return ids;
}
