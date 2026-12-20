// Rectangle with position and dimensions, used by the packing algorithms.

export default class Rect {
  x: number;
  y: number;
  width: number;
  height: number;

  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  clone(): Rect {
    return new Rect(this.x, this.y, this.width, this.height);
  }

  hitTest(other: Rect): boolean {
    return Rect.hitTest(this, other);
  }

  static hitTest(a: Rect, b: Rect): boolean {
    return (
      a.x >= b.x &&
      a.y >= b.y &&
      a.x + a.width <= b.x + b.width &&
      a.y + a.height <= b.y + b.height
    );
  }
}
