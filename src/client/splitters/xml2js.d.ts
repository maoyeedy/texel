// Minimal ambient module declaration for the 'xml2js' package, which ships
// no type definitions of its own. Only the API used by this project is declared.

declare module "xml2js" {
  /** Callback receiving the parse error or the converted document. */
  export type ParseStringCallback = (err: Error | null, result: any) => void;

  /** Parser options are passed through to the underlying sax parser. */
  export interface ParserOptions {
    [key: string]: unknown;
  }

  export function parseString(xml: string, callback: ParseStringCallback): void;
  export function parseString(xml: string, options: ParserOptions, callback: ParseStringCallback): void;

  const xml2js: {
    parseString: typeof parseString;
  };

  export default xml2js;
}
