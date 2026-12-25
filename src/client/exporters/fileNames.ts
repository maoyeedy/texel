/** The files of an export: one image per sheet, then one data file per sheet. */
export function exportFileNames(textureName: string, textureFormat: string, fileExt: string, sheets: number): { images: string[]; data: string[] } {
  const names = Array.from({ length: sheets }, (_, ix) => textureName + (sheets > 1 ? `-${ix}` : ""));
  return { images: names.map((name) => `${name}.${textureFormat}`), data: names.map((name) => `${name}.${fileExt}`) };
}
