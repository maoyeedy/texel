import type { IPackedRect, IPackOptions } from '../types.ts';

interface ISize {
    width: number;
    height: number;
}

class TextureRenderer {

    buffer: HTMLCanvasElement;
    width: number;
    height: number;

    constructor(data: IPackedRect[], options: IPackOptions = {}) {
        this.buffer = document.createElement("canvas");

        this.width = 0;
        this.height = 0;

        this.render(data, options);
    }

    static getSize(data: IPackedRect[], options: IPackOptions = {}): ISize {
        let width = options.width || 0;
        let height = options.height || 0;

        const padding = options.padding || 0;
        const extrude = options.extrude || 0;

        if (!options.fixedSize) {
            width = 0;
            height = 0;

            for (const item of data) {

                let w = item.frame.x + item.frame.w;
                let h = item.frame.y + item.frame.h;

                if (item.rotated) {
                    w = item.frame.x + item.frame.h;
                    h = item.frame.y + item.frame.w;
                }


                if (w > width) {
                    width = w;
                }
                if (h > height) {
                    height = h;
                }
            }

            width += padding + extrude;
            height += padding + extrude;
        }

        if (options.powerOfTwo) {
            const sw = Math.round(Math.log(width) / Math.log(2));
            const sh = Math.round(Math.log(height) / Math.log(2));

            let pw = Math.pow(2, sw);
            let ph = Math.pow(2, sh);

            if (pw < width) pw = Math.pow(2, sw + 1);
            if (ph < height) ph = Math.pow(2, sh + 1);

            width = pw;
            height = ph;
        }

        return { width, height };
    }

    render(data: IPackedRect[], options: IPackOptions = {}): void {
        const ctx = this.buffer.getContext("2d")!;

        const { width, height } = TextureRenderer.getSize(data, options);

        this.width = width;
        this.height = height;
        this.buffer.width = width;
        this.buffer.height = height;

        ctx.clearRect(0, 0, width, height);

        for (const item of data) {
            this.renderItem(ctx, item, options);
        }

    }

    scale(val: number): HTMLCanvasElement {
        if (val === 1) return this.buffer;

        const tempBuffer = document.createElement("canvas");
        tempBuffer.width = Math.round(this.buffer.width * val) || 1;
        tempBuffer.height = Math.round(this.buffer.height * val) || 1;

        const tempCtx = tempBuffer.getContext("2d")!;
        tempCtx.drawImage(this.buffer, 0, 0, this.buffer.width, this.buffer.height, 0, 0, tempBuffer.width, tempBuffer.height);

        return tempBuffer;
    }

    renderExtrude(ctx: CanvasRenderingContext2D, item: IPackedRect, options: IPackOptions): void {
        if (!options.extrude) return;

        let dx = item.frame.x;
        let dy = item.frame.y;

        if (item.rotated) {
            dx = 0;
            dy = 0;
        }

        const img = item.image!;
        const extrude = options.extrude;

        //Draw corners
        ctx.drawImage(img,
            0, 0,
            1, 1,
            dx - extrude, dy - extrude,
            extrude, extrude);

        ctx.drawImage(img,
            0, item.sourceSize.h - 1,
            1, 1,
            dx - extrude, dy + item.frame.h,
            extrude, extrude);

        ctx.drawImage(img,
            item.sourceSize.w - 1, 0,
            1, 1,
            dx + item.frame.w, dy - extrude,
            extrude, extrude);

        ctx.drawImage(img,
            item.sourceSize.w - 1, item.sourceSize.h - 1,
            1, 1,
            dx + item.frame.w, dy + item.frame.h,
            extrude, extrude);

        //Draw borders
        ctx.drawImage(img,
            0, item.spriteSourceSize.y,
            1, item.spriteSourceSize.h,
            dx - extrude, dy,
            extrude, item.frame.h);

        ctx.drawImage(img,
            item.sourceSize.w - 1, item.spriteSourceSize.y,
            1, item.spriteSourceSize.h,
            dx + item.frame.w, dy,
            extrude, item.frame.h);

        ctx.drawImage(img,
            item.spriteSourceSize.x, 0,
            item.spriteSourceSize.w, 1,
            dx, dy - extrude,
            item.frame.w, extrude);

        ctx.drawImage(img,
            item.spriteSourceSize.x, item.sourceSize.h - 1,
            item.spriteSourceSize.w, 1,
            dx, dy + item.frame.h,
            item.frame.w, extrude);

    }

    renderItem(ctx: CanvasRenderingContext2D, item: IPackedRect, options: IPackOptions): void {
        if (!item.skipRender) {

            const img = item.image!;

            if (item.rotated) {
                ctx.save();
                ctx.translate(item.frame.x + item.frame.h, item.frame.y);

                ctx.rotate(Math.PI / 2);

                this.renderExtrude(ctx, item, options);

                ctx.drawImage(img,
                    item.spriteSourceSize.x, item.spriteSourceSize.y,
                    item.spriteSourceSize.w, item.spriteSourceSize.h,
                    0, 0,
                    item.frame.w, item.frame.h);

                ctx.restore();
            }
            else {
                this.renderExtrude(ctx, item, options);

                ctx.drawImage(img,
                    item.spriteSourceSize.x, item.spriteSourceSize.y,
                    item.spriteSourceSize.w, item.spriteSourceSize.h,
                    item.frame.x, item.frame.y,
                    item.frame.w, item.frame.h);
            }
        }
    }
}

export default TextureRenderer;
