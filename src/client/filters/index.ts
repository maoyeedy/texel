import Filter from "./Filter.ts";
import Mask from "./Mask.ts";
import Grayscale from "./Grayscale.ts";

/** All available image filters, in display order. */
const list = [Filter, Mask, Grayscale];

/**
 * Finds a filter class by its type name.
 * @param type - The filter type string (e.g., "mask", "grayscale").
 * @returns The filter class, or null if not found.
 */
function getFilterByType(type: string): typeof Filter | null {
  for (const item of list) {
    if (item.type === type) {
      return item;
    }
  }
  return null;
}

export { getFilterByType };
export default list;
