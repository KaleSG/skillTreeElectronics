// Datatypes
export class Vector2D {
  #xi: [number, number];

  constructor(components: [number, number]) {
    if (!Number.isFinite(components[0]) || !Number.isFinite(components[1])) {
      throw new Error("Tried initializing a vector with non-number values");
    }

    this.#xi = [...components];
  }

  static angleBetween(v1: Vector2D, v2: Vector2D) {
    return Math.atan2(Vector2D.cross(v1, v2), Vector2D.dot(v1, v2));
  }

  // Static methods on Vector2D objects
  static dot(v1: Vector2D, v2: Vector2D): number {
    return v1.#xi[0] * v2.#xi[0] + v1.#xi[1] * v2.#xi[1];
  }

  // Returns cross product between v1 x v2. Positive if v2 is less than pi rad counterclockwise of v1, negative otherwise.
  static cross(v1: Vector2D, v2: Vector2D): number {
    return v1.#xi[0] * v2.#xi[1] - v1.#xi[1] * v2.#xi[0];
  }

  static add(v1: Vector2D, v2: Vector2D) {
    return new Vector2D([v1.#xi[0] + v2.#xi[0], v1.#xi[1] + v2.#xi[1]]);
  }

  static scale(v: Vector2D, scalar: number) {
    return new Vector2D([v.#xi[0] * scalar, v.#xi[1] * scalar]);
  }

  static subtract(subtract_from: Vector2D, subtract: Vector2D) {
    return new Vector2D([subtract_from.#xi[0] - subtract.#xi[0], subtract_from.#xi[1] - subtract.#xi[1]]);
  }

  // Instance cloning method
  clone(): Vector2D {
    return new Vector2D(this.#xi);
  }

  // Calculated Properties of Vector2D Object
  get normSquared(): number {
    return this.#xi[0] ** 2 + this.#xi[1] ** 2;
  }

  get norm(): number {
    const max_xi = Math.max(Math.abs(this.#xi[0]), Math.abs(this.#xi[1]));
    if (max_xi === 0) return 0;
    return max_xi * Math.sqrt((this.#xi[0] / max_xi) ** 2 + (this.#xi[1] / max_xi) ** 2);
  }

  get unit(): Vector2D {
    const norm = this.norm;
    if (norm === 0) return new Vector2D([0, 0]);
    return new Vector2D([this.#xi[0] / norm, this.#xi[1] / norm]);
  }

  get unitPerp(): Vector2D {
    const unit = this.unit;
    unit.#xi = [0 - unit.y, unit.x];
    return unit;
  }

  get perp(): Vector2D {
    return new Vector2D([0 - this.y, this.x]);
  }

  // Parameters of a Vector2D instance
  get x(): number {
    return this.#xi[0];
  }

  get y(): number {
    return this.#xi[1];
  }

  // Parameter setters of a Vector2D instance
  set x(x: number) {
    if (!Number.isFinite(x)) {
      throw new Error("Tried setting x to non-number value");
    }
    this.#xi[0] = x;
  }

  set y(y: number) {
    if (!Number.isFinite(y)) {
      throw new Error("Tried setting y to non-number value");
    }
    this.#xi[1] = y;
  }
}

export class Matrice2D {
  #aii: [number, number, number, number];

  static createRotationMatrice(angle: number): Matrice2D {
    if (!Number.isFinite(angle)) {
      throw new Error("angle is not finite, cannot create rotation matrice");
    }
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);

    return new Matrice2D([cos, -sin, sin, cos]);
  }

  static add(A: Matrice2D, B: Matrice2D): Matrice2D {
    return new Matrice2D([A.#aii[0] + B.#aii[0], A.#aii[1] + B.#aii[1], A.#aii[2] + B.#aii[2], A.#aii[3] + B.#aii[3]]);
  }

  static subtract(A: Matrice2D, B: Matrice2D): Matrice2D {
    return new Matrice2D([A.#aii[0] - B.#aii[0], A.#aii[1] - B.#aii[1], A.#aii[2] - B.#aii[2], A.#aii[3] - B.#aii[3]]);
  }

  static scale(A: Matrice2D, scalar: number): Matrice2D {
    return new Matrice2D([A.#aii[0] * scalar, A.#aii[1] * scalar, A.#aii[2] * scalar, A.#aii[3] * scalar]);
  }

  static multiply(A: Matrice2D, B: Matrice2D): Matrice2D {
    const a = A.#aii;
    const b = B.#aii;
    return new Matrice2D([
      a[0] * b[0] + a[1] * b[2],
      a[0] * b[1] + a[1] * b[3],
      a[2] * b[0] + a[3] * b[2],
      a[2] * b[1] + a[3] * b[3],
    ]);
  }

  getEntry(row: number, col: number) {
    return this.#aii[2 * (row - 1) + (col - 1)];
  }

  applyToVector(v: Vector2D): Vector2D {
    return new Vector2D([this.#aii[0] * v.x + this.#aii[1] * v.y, this.#aii[2] * v.x + this.#aii[3] * v.y]);
  }

  constructor(entries: [number, number, number, number]) {
    this.#aii = [...entries];
  }
}
