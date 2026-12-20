// Ambient declarations for asset files imported as embedded text (bun text
// loader), so they are bundled into the compiled CLI binary.

declare module "*.mst" {
  const content: string;
  export default content;
}

declare module "*.csv" {
  const content: string;
  export default content;
}
