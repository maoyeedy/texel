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
  cssUrl: (value: string) => string;
  cssClass: (name: string) => string;
};

// Tab, newline and CR become references: a parser turns the raw characters into spaces or newlines.
const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\t": "&#9;", "\n": "&#10;", "\r": "&#13;" };

// Outside the XML 1.0 Char production, so not even a reference can hold them.
const NOT_XML = /(?![\t\n\r\u007f-\u009f])\p{Cc}|[\ufffe\uffff]|\p{Surrogate}/u;

/** CSS.escape(), which the CLI does not have (CSSOM, "serialize an identifier"). */
function cssIdentifier(value: string): string {
  return value.replace(/[^\u0080-\u{10ffff}\w-]|^-?\d|^-$/gu, (match) => {
    if (match === "-") return "\\-";
    const last = match.slice(-1);
    if (last === "\0") return "\ufffd";
    // A digit that starts the identifier, and a control character, need their code point.
    const escaped = /[\d\p{Cc}]/u.test(last) ? `\\${last.charCodeAt(0).toString(16)} ` : `\\${last}`;
    return match.slice(0, -1) + escaped;
  });
}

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
    const bad = NOT_XML.exec(value);
    if (bad) {
      const code = bad[0].charCodeAt(0).toString(16).toUpperCase().padStart(4, "0");
      throw new Error(`Cannot export ${JSON.stringify(value)}: it has the character U+${code}, which XML cannot hold. Rename it.`);
    }
    return value.replace(/[&<>"\t\n\r]/g, (char) => XML_ENTITIES[char]);
  },
  // Selects the elements whose class attribute is the name. HTML splits that at whitespace,
  // so a name with whitespace is a compound selector over its parts.
  cssClass: (name: string): string => {
    const parts = name.split(/[\t\n\f\r ]+/).filter(Boolean);
    return (parts.length ? parts : [name]).map((part) => `.${cssIdentifier(part)}`).join("");
  },
  // The inside of an unquoted CSS url(). Percent-encodes what would end the url() or mean something else in a URL.
  cssUrl: (value: string): string => {
    return value.replace(/[ "'()%#?:\\]|\p{Cc}/gu, (char) => (char < "\u0080" ? `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}` : encodeURIComponent(char)));
  },
};

export default formatters;
