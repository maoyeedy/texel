import { MaxRectsPacker as MaxRectsPackerEngine, PACKING_LOGIC } from "maxrects-packer";
import type { IOption, IRectangle } from "maxrects-packer";
import Packer from "./Packer.ts";
import type { IPackerMethodProps } from "./Packer.ts";
import type { IPackedRect } from "../types.ts";

const METHOD: Record<string, string> = {
  Smart: "Smart",
  SmartArea: "SmartArea",
  Square: "Square",
  SquareArea: "SquareArea",
  // SmartSquare: "SmartSquare",
  // SmartSquareArea: "SmartSquareArea"
};

/** Input rect handed to the maxrects-packer engine; the engine writes x/y/rot onto it. */
interface IEngineInputRect {
  width: number;
  height: number;
  data: IPackedRect;
  turned: boolean;
}

/** Rect shape after the engine packed it: our data reference plus the engine-written rot flag.
 *  IRectangle's index signature types extra props as any, so the data/rot props are narrowed here. */
type IEngineOutputRect = IRectangle & { data: IPackedRect; turned: boolean; rot: boolean };

class MaxRectsPacker extends Packer {
  binWidth: number;
  binHeight: number;
  allowRotate: boolean;

  constructor(width: number, height: number, allowRotate: boolean = false) {
    super();

    this.binWidth = width;
    this.binHeight = height;
    this.allowRotate = allowRotate;
  }

  pack(data: IPackedRect[], method: string): IPackedRect[] {
    const options: IOption = {
      smart: method === METHOD.Smart || method === METHOD.SmartArea || method === METHOD.SmartSquare || method === METHOD.SmartSquareArea,
      pot: false,
      square: method === METHOD.Square || method === METHOD.SquareArea || method === METHOD.SmartSquare || method === METHOD.SmartSquareArea,
      allowRotation: this.allowRotate,
      logic: method === METHOD.Smart || method === METHOD.Square || method === METHOD.SmartSquare ? PACKING_LOGIC.MAX_EDGE : PACKING_LOGIC.MAX_AREA,
    };

    const packer = new MaxRectsPackerEngine<IRectangle>(this.binWidth, this.binHeight, 0, options);

    const input: IEngineInputRect[] = [];

    for (const item of data) {
      const { w, h } = item.frame;
      // The engine gives a rect larger than the bin its own oversized bin without trying to rotate it, so turn it here.
      const turned = this.allowRotate && (w > this.binWidth || h > this.binHeight) && h <= this.binWidth && w <= this.binHeight;
      input.push({ width: turned ? h : w, height: turned ? w : h, data: item, turned });
    }

    // The engine treats the input objects as IRectangle and mutates them in place.
    packer.addArray(input as unknown as IRectangle[]);

    const bin = packer.bins[0];
    const rects = bin.rects as IEngineOutputRect[];

    const res: IPackedRect[] = [];

    for (const item of rects) {
      item.data.frame.x = item.x;
      item.data.frame.y = item.y;
      if (item.turned !== !!item.rot) {
        item.data.rotated = true;
      }
      res.push(item.data);
    }

    return res;
  }

  static get type(): string {
    return "MaxRectsPacker";
  }

  static get methods(): Record<string, string> {
    return METHOD;
  }

  static getMethodProps(id: string = ""): IPackerMethodProps {
    switch (id) {
      case METHOD.Smart:
        return { name: "Smart edge logic", description: "" };
      case METHOD.SmartArea:
        return { name: "Smart area logic", description: "" };
      case METHOD.Square:
        return { name: "Square edge logic", description: "" };
      case METHOD.SquareArea:
        return { name: "Square area logic", description: "" };
      case METHOD.SmartSquare:
        return { name: "Smart square edge logic", description: "" };
      case METHOD.SmartSquareArea:
        return { name: "Smart square area logic", description: "" };
      default:
        throw Error("Unknown method " + id);
    }
  }
}

export default MaxRectsPacker;
