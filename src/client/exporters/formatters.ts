// Template formatters available in exporter templates, e.g. {{ frame.x | add: 2 }}.
// Converted from CommonJS (module.exports) to an ESM default export.

export type IExporterFormatters = {
    add: (v1: number, v2: number) => number;
    subtract: (v1: number, v2: number) => number;
    multiply: (v1: number, v2: number) => number;
    divide: (v1: number, v2: number) => number;
    offsetLeft: (start: number, size1: number, size2: number) => number;
    offsetRight: (start: number, size1: number, size2: number) => number;
    mirror: (start: number, size1: number, size2: number) => number;
    escapeName: (name: string) => string;
};

const formatters: IExporterFormatters = {
    add: (v1: number, v2: number): number => {
        return v1 + v2;
    },
    subtract: (v1: number, v2: number): number => {
        return v1 - v2;
    },
    multiply: (v1: number, v2: number): number => {
        return v1 * v2;
    },
    divide: (v1: number, v2: number): number => {
        return v1 / v2;
    },
    offsetLeft: (start: number, size1: number, size2: number): number => {
        const x1 = start + size1 / 2;
        const x2 = size2 / 2;
        return x1 - x2;
    },
    offsetRight: (start: number, size1: number, size2: number): number => {
        const x1 = start + size1 / 2;
        const x2 = size2 / 2;
        return x2 - x1;
    },
    mirror: (start: number, size1: number, size2: number): number => {
        return size2 - start - size1;
    },
    escapeName: (name: string): string => {
        return name.replace(/%/g, "%25")
            .replace(/#/g, "%23")
            .replace(/:/g, "%3A")
            .replace(/;/g, "%3B")
            .replace(/\\/g, "-")
            .replace(/\//g, "-");
    }
};

export default formatters;
