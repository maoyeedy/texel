import MaxRectsPacker from "./MaxRectsPacker.ts";
import MaxRectsBin from "./MaxRectsBin.ts";
import OptimalPacker from "./OptimalPacker.ts";
import type { IPackerClass } from "./Packer.ts";

/** All available packer implementations, in display order. */
const list: IPackerClass[] = [MaxRectsBin, MaxRectsPacker, OptimalPacker];

/**
 * Finds a packer class by its type name.
 * @param type - The packer type string (e.g., "MaxRectsBin").
 * @returns The packer class, or null if not found.
 */
function getPackerByType(type: string): IPackerClass | null {
  for (const item of list) {
    if (item.type === type) {
      return item;
    }
  }
  return null;
}

export { getPackerByType };
export default list;
