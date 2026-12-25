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
  pivotLeft: (sourceSize: number, offset: number, frameSize: number) => number;
  pivotBottom: (sourceSize: number, offset: number, frameSize: number) => number;
  escapeName: (name: string) => string;
  jsonString: (value: string) => string;
  xmlEscape: (value: string) => string;
};

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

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
  // Centre of the source image as a fraction of the trimmed frame, measured
  // from the frame's left or bottom edge; offset is the left or top trim.
  pivotLeft: (sourceSize: number, offset: number, frameSize: number): number => {
    return (sourceSize / 2 - offset) / frameSize;
  },
  pivotBottom: (sourceSize: number, offset: number, frameSize: number): number => {
    return (frameSize + offset - sourceSize / 2) / frameSize;
  },
  escapeName: (name: string): string => {
    return name.replace(/%/g, "%25").replace(/#/g, "%23").replace(/:/g, "%3A").replace(/;/g, "%3B").replace(/\\/g, "-").replace(/\//g, "-");
  },
  // The inside of a JSON string literal; the template supplies the quotes.
  jsonString: (value: string): string => {
    return JSON.stringify(value).slice(1, -1);
  },
  // Text or a double-quoted attribute. Leaves "/" and "=" alone, unlike {{ }}.
  xmlEscape: (value: string): string => {
    return value.replace(/[&<>"]/g, (char) => XML_ENTITIES[char]);
  },
};

export default formatters;
