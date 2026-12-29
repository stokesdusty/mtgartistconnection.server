// Shared by AllCards (Scryfall artist filtering) and the photo form (matching a printing's
// artist to ours).
export const normalizeArtistName = (str: string) =>
  str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\./g, " ")
    .replace(/-/g, " ")
    .replace(/"/g, "")
    .replace(/[()]/g, "")
    .replace(/'/g, " ")
    .replace(/,/g, "")
    .replace(/\s+/g, "")
    .trim();
