class Filter {
    constructor() {
    }

    apply(buffer: HTMLCanvasElement): HTMLCanvasElement {

        const retCanvas = document.createElement("canvas");
        const retCtx = retCanvas.getContext("2d")!;

        retCanvas.width = buffer.width;
        retCanvas.height = buffer.height;

        const bufferCtx = buffer.getContext("2d")!;
        const imageData = bufferCtx.getImageData(0, 0, buffer.width, buffer.height);

        retCtx.putImageData(this.applyImageData(imageData), 0, 0);

        return retCanvas;
    }

    applyImageData(imageData: ImageData): ImageData {
        return imageData;
    }

    static get type(): string {
        return "none";
    }
}

export default Filter;
