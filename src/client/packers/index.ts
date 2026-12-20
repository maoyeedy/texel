import MaxRectsPacker from "./MaxRectsPacker.ts";
import MaxRectsBin from "./MaxRectsBin.ts";
import OptimalPacker from "./OptimalPacker.ts";
import type { IPackerClass } from "./Packer.ts";

const list: IPackerClass[] = [
    MaxRectsBin,
    MaxRectsPacker,
    OptimalPacker
];

function getPackerByType(type: string): IPackerClass | null {
    for(const item of list) {
        if(item.type === type) {
            return item;
        }
    }
    return null;
}

export { getPackerByType };
export default list;
