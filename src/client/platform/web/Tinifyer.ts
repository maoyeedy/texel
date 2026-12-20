// TinyPNG compression is not available in the web version;
// image data is passed through unchanged.
import type { IPackOptions } from '../../types.ts';

class Tinifyer {
    static start(imageData: string, packOptions: IPackOptions): Promise<string> {
        return Promise.resolve(imageData);
    }
}

export default Tinifyer;
