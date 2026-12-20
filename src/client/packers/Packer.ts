import type { IPackedRect } from "../types.ts";

/** Name/description pair returned by a packer's getMethodProps. */
export interface IPackerMethodProps {
    name: string;
    description: string;
}

/** Constructor + static metadata shape shared by all packer classes. */
export interface IPackerClass {
    new (width: number, height: number, allowRotate?: boolean): Packer;
    readonly type: string;
    readonly methods: Record<string, string>;
    getMethodProps(id?: string): IPackerMethodProps;
}

const METHOD: Record<string, string> = {
    Default: "Default"
};

/**
 * Abstract base class for all packers.
 * Subclasses override pack() and the static metadata getters.
 */
abstract class Packer {

    constructor() {
    }

    pack(data: IPackedRect[], method: string): IPackedRect[] {
        throw Error("Abstarct method. Override it.");
    }


    static get type(): string {
        return "Default";
    }

    static get methods(): Record<string, string> {
        return METHOD;
    }

    static getMethodProps(): IPackerMethodProps {
        return {name: "Default", description: "Default placement"};
    }
}

export default Packer;
