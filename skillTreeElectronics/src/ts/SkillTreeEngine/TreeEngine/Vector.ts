/** Vectors library for tree-engine graphics. don't use this for anything else */
export class Vector {
  x: number;
  y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  //mutations
  scale(c: number) {
    this.x *= c;
    this.y *= c;
  }

  add(v: Vector) {
    this.x += v.x;
    this.y += v.y;
  }

  subtract(v: Vector) {
    this.x -= v.x;
    this.y -= v.y;
  }

  // properties
  get normSquared(): number {
    return this.x ** 2 + this.y ** 2;
  }

  get norm(): number {
    if (this.x != 0 || this.y != 0) {
      const scale_factor = Math.max(Math.abs(this.x), Math.abs(this.y));
      const scaled_x = this.x / scale_factor;
      const scaled_y = this.y / scale_factor;

      return scale_factor * Math.sqrt(scaled_x ** 2 + scaled_y ** 2);
    } else {
      return 0;
    }
  }

  get unit(): Vector {
    if (this.x != 0 || this.y != 0) {
      const clone = this.clone();
      const norm = clone.norm;
      clone.x /= norm;
      clone.y /= norm;
      return clone;
    } else {
      return new Vector(0, 0);
    }
  }

  /** Returns a new vector orthogonal and of magnitude 1 to the current vector.
   * This is the same as a 90 degree CC rotation of the unit vector.
   */
  get orthogonalUnit(): Vector {
    if (this.x != 0 || this.y != 0) {
      const orthogonalUnit = new Vector(-this.y, this.x);
      const norm = orthogonalUnit.norm;
      orthogonalUnit.x /= norm;
      orthogonalUnit.y /= norm;
      return orthogonalUnit;
    } else {
      return new Vector(0, 0);
    }
  }

  clone(): Vector {
    return new Vector(this.x, this.y);
  }
}

// functions on vectors
export function dot(v1: Vector, v2: Vector) {
  return v1.x * v2.x + v1.y * v2.y;
}

/** counterclockwise rotation */
export class RotationMatrix {
  r1: Vector;
  r2: Vector;

  constructor(angle: number) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);

    this.r1 = new Vector(cos, -sin);
    this.r2 = new Vector(sin, cos);
  }

  rotate(v: Vector): Vector {
    return new Vector(dot(v, this.r1), dot(v, this.r2));
  }
}
