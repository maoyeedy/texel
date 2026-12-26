/** The part of a loaded image that identifies its content: a data URL or plain base64. */
interface ILoadedImage {
  _base64?: string;
}

/** Compares the pixels' bytes only: loaders write different MIME types for the same JPEG. */
function sameContent(a: ILoadedImage, b: ILoadedImage): boolean {
  const bytes = (image: ILoadedImage): string | undefined => image._base64?.slice(image._base64.indexOf(",") + 1);
  return bytes(a) === bytes(b);
}

/** Returns the name with a number before its extension that no given map uses yet. */
function freeName(name: string, ...taken: Record<string, unknown>[]): string {
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > name.lastIndexOf("/") + 1 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let ix = 2;
  while (taken.some((map) => Object.hasOwn(map, `${stem}-${ix}${ext}`))) ix++;
  return `${stem}-${ix}${ext}`;
}

/** Names that would replace a listed image with different content. */
export function findNameClashes(current: Record<string, ILoadedImage>, added: Record<string, ILoadedImage>): string[] {
  return Object.keys(added).filter((name) => Object.hasOwn(current, name) && !sameContent(current[name], added[name]));
}

/** The removed images that the list does not hold again, under a free name or with other content. */
export function missingImages<T extends ILoadedImage>(current: Record<string, T>, removed: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(removed).filter(([name, image]) => !Object.hasOwn(current, name) || !sameContent(current[name], image)));
}

/** Makes these images the whole selection and returns the names they are listed under. */
export function selectOnly<T extends { selected?: boolean }>(images: Record<string, T>, chosen: readonly T[]): string[] {
  const wanted = new Set(chosen);
  for (const image of Object.values(images)) image.selected = wanted.has(image);
  return Object.keys(images).filter((name) => images[name].selected);
}

/** Adds one image under its name, or under a free one when the name holds different content. */
export function addKeepingBoth<T extends ILoadedImage>(images: Record<string, T>, name: string, image: T, reserved: Record<string, unknown> = {}): void {
  const clash = Object.hasOwn(images, name) && !sameContent(images[name], image);
  images[clash ? freeName(name, images, reserved) : name] = image;
}

/** Returns the current images plus the added ones; keepBoth renames an added image instead of replacing. */
export function mergeImages<T extends ILoadedImage>(current: Record<string, T>, added: Record<string, T>, keepBoth: boolean): Record<string, T> {
  const merged = { ...current };
  for (const name of Object.keys(added)) {
    if (keepBoth) addKeepingBoth(merged, name, added[name], added);
    else merged[name] = added[name];
  }
  return merged;
}

/** Splits off the selected images, to be given back by mergeImages() on Undo. */
export function removeSelected<T extends { selected?: boolean }>(images: Record<string, T>): { kept: Record<string, T>; removed: Record<string, T> } {
  const kept: Record<string, T> = {};
  const removed: Record<string, T> = {};
  for (const [name, image] of Object.entries(images)) (image.selected ? removed : kept)[name] = image;
  return { kept, removed };
}
