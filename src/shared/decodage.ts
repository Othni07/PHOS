/** Un vidéoprojecteur affiche au mieux 1920 : au-delà, on transporte pour rien. */
export const LARGEUR_MAX = 1920;

export function decoderImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Ce fichier n'est pas une image lisible."));
    };
    img.src = url;
  });
}

/** Ramène l'image à la largeur utile et la recompresse en JPEG. */
export function reencoder(img: HTMLImageElement, qualite: number): string {
  const ratio = Math.min(1, LARGEUR_MAX / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * ratio);
  canvas.height = Math.round(img.naturalHeight * ratio);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossible de préparer l'image.");
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", qualite);
}
