import { Matrice2D, Vector2D } from "./Vector";

const svgNS = "http://www.w3.org/2000/svg";

/** An abstract class that allows interacting with SVG Graphic DOM elements as normal JS/TS Objects with get/set properties. */
export class CanvasObject {
  _dom_element: SVGGraphicsElement;

  /** Initializes a new CanvasObject with an underlying grahpics element
   * @param svg_graphics_element - The underlying SVG Graphics Element to be interfacable using the CanvasObject class
   */
  constructor(svg_graphics_element: SVGGraphicsElement) {
    this._dom_element = svg_graphics_element;
  }

  /** Returns the underlying SVG Graphics Element as a standard js DOM object to be interfaced directly. */
  get domElement() {
    return this._dom_element;
  }

  /** Removes the underlying element from DOM and memory. */
  destroy() {
    this._dom_element.remove();
  }

  /* An abstract method that updates the underlying dom element of this object; must be implemented by underlying classes. You cannot call this  */
  update() {
    throw new Error(
      "Cannot call update on CanvasObject. Canvas Objects are intended to function as abstract classes; not objects themselves. Please initialize using a implemented object class.",
    );
  }
}

export class Line extends CanvasObject {
  _x0: Vector2D;
  _x1: Vector2D;

  constructor(x1: Vector2D, x2: Vector2D) {
    super(document.createElementNS(svgNS, "line"));
    this._x0 = x1;
    this._x1 = x2;

    this.update();
  }

  update() {
    this._dom_element.setAttribute("x1", this._x0.x.toString());
    this._dom_element.setAttribute("y1", (-this._x0.y).toString());

    this._dom_element.setAttribute("x2", this._x1.x.toString());
    this._dom_element.setAttribute("y2", (-this._x1.y).toString());
  }

  get x0() {
    return this._x0.clone();
  }

  get x1() {
    return this._x1.clone();
  }

  set x0(start_pos: Vector2D) {
    this._x0 = start_pos.clone();
    this.update();
  }

  set x1(end_pos: Vector2D) {
    this._x1 = end_pos.clone();
    this.update();
  }
}

export class Hexagon extends CanvasObject {
  
  static unit_vertices: Vector2D[] = getNGonVertices(6);
  _center: Vector2D;


  constructor(radius: number, center: Vector2D) {
    super(document.createElementNS(svgNS,'polygon'));
    this._center = center;

    const scaled_vertices: Vector2D[] = Hexagon.unit_vertices.map(vertice=> {
      return Vector2D.scale(vertice,radius);
    })

    this._dom_element.setAttribute('points',vertice_list_to_string(scaled_vertices));

  }
  
}

// Polygon Mapping Helpers
function vertice_list_to_string(vertices: Vector2D[]) {
  let vertice_string = "";
  for (const vertice of vertices) {
    vertice_string += `${vertice.x},${vertice.y} `
  }
  return vertice_string;
}

function getNGonVertices(n_sides: number ): Vector2D[] {

  if (!Number.isInteger(n_sides) || n_sides < 3) {
    throw new Error("regular polygon must have n integer sides greater or equal to 3");
  }

  const delta_angle: number = 2*Math.PI/n_sides;
  const rotation_matrice: Matrice2D = Matrice2D.createRotationMatrice(delta_angle);

  const vertices: Vector2D[] = [];
  let current_vertice: Vector2D = new Vector2D([1,0]);
  for (let i_side = 0; i_side<n_sides; i_side++) {
    vertices.push(current_vertice);
    current_vertice = rotation_matrice.applyToVector(current_vertice);
  }

  return vertices;

}