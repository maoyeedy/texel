import Packer from "./Packer.ts";
import type { IPackerMethodProps } from "./Packer.ts";
import type { IPackedRect } from "../types.ts";

const METHOD: Record<string, string> = {
    Automatic: "Automatic"
};

class OptimalPacker extends Packer {
    constructor(width: number, height: number, allowRotate: boolean = false) {
        super();
    }

    pack(data: IPackedRect[], method: string): IPackedRect[] {
        throw new Error('OptimalPacker is a dummy and cannot be used directly');
    }

    static get type(): string {
        return "OptimalPacker";
    }

    static get methods(): Record<string, string> {
        return METHOD;
    }

    static getMethodProps(id: string = ''): IPackerMethodProps {
        switch(id) {
            case METHOD.Automatic:
                return {name: "Automatic", description: ""};
            default:
                throw Error("Unknown method " + id);
        }
    }
}

export default OptimalPacker;
