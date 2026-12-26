/** The files of an export: one image per sheet, then one data file per sheet. Unity's "meta" is named after its whole image. */
export function exportFileNames(textureName: string, textureFormat: string, fileExt: string, sheets: number): { images: string[]; data: string[] } {
  const names = Array.from({ length: sheets }, (_, ix) => textureName + (sheets > 1 ? `-${ix}` : ""));
  const images = names.map((name) => `${name}.${textureFormat}`);
  return { images, data: fileExt === "meta" ? images.map((image) => `${image}.meta`) : names.map((name) => `${name}.${fileExt}`) };
}

/** Several sheets' files in one line: "texture-0..2.png". */
export function fileLine(names: string[]): string {
  const first = names[0];
  if (names.length === 1) return first;
  const at = first.lastIndexOf("-0.");
  return `${first.slice(0, at)}-0..${names.length - 1}${first.slice(at + 2)}`;
}
