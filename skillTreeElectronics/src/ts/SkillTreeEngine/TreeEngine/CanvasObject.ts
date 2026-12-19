import { Matrice2D, Vector2D } from "./Vector";
const svgNS = "http://www.w3.org/2000/svg";

/** An abstract class that allows interacting with SVG Graphic DOM elements as normal JS/TS Objects with get/set properties. */
export class CanvasObject {
  _dom_element: SVGGraphicsElement;
  deleted: boolean = false;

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
    this.deleted = true;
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
  _radius: number;

  constructor(center: Vector2D = new Vector2D([0, 0]), radius: number = 50) {
    super(document.createElementNS(svgNS, "polygon"));
    this._center = center;
    this._radius = radius;

    this.radius = radius;
    this.update();
  }

  get position() {
    return this._center.clone();
  }

  set position(pos: Vector2D) {
    this._center = pos.clone();
    this.update();
  }

  set radius(radius: number) {
    this._radius = radius;

    const scaled_vertices: Vector2D[] = Hexagon.unit_vertices.map((vertice) => {
        return Vector2D.scale(vertice,  this._radius);
      });

        this._dom_element.setAttribute("points", vertice_list_to_string(scaled_vertices));

  }

  /** update Hexagon position from center property */
  update() {
    this.domElement.style.transform = `translate(${this._center.x}px,${-this._center.y}px)`;
  }
}

export class Text extends CanvasObject {

    _center: Vector2D;
    _font_size: number;

  constructor(text: string = "placeholder_text", font_size: number = 16, center: Vector2D = new Vector2D([0,0])) {
    const text_svg_element: SVGTextElement = document.createElementNS(svgNS, "text");
    super(text_svg_element);
    this._center = center;
    this._font_size = font_size;
    text_svg_element.textContent = text;

    text_svg_element.setAttribute("text-anchor", "middle");
    text_svg_element.setAttribute("dominant-baseline", "central");


    text_svg_element.textContent = text;

    this.update();
  }

  update() {
    this.domElement.setAttribute("font-size", this._font_size.toString());

    this.domElement.setAttribute("x", this._center.x.toString());
    this.domElement.setAttribute("y", this._center.y.toString());
  
  }

  set position(pos: Vector2D) {
    this._center = pos.clone();
    this.update();
  }

  get position(): Vector2D {
    return this._center.clone();
  }

  set fontSize(size: number) {
    this._font_size = size;
    this.update();
  }

  get textContent() {
    return this._dom_element.textContent;
  }

  set textContent(content: string) {
    this._dom_element.textContent = content;
  }
  
}

export class Group extends CanvasObject {
  #group_objects: CanvasObject[];
  _center: Vector2D;

  constructor(objects: CanvasObject[], center: Vector2D = new Vector2D([0,0])) {
    const group_element = document.createElementNS(svgNS,"g");
    super(group_element);

    this.#group_objects = objects;
    this._center = center;
    
    this.#group_objects.forEach(CanvasObject=> {
      group_element.appendChild(CanvasObject.domElement);
    })
  }

  set position(pos: Vector2D) {
    this._center = pos.clone();
    this.update();
  }

  get position(): Vector2D {
    return this._center.clone();
  }

  destroy() {
    this.#group_objects.forEach(groupObject=> groupObject.destroy());

  }
 
  update() {
    this.domElement.style.transform = `translate(${this._center.x}px,${-this._center.y}px)`;
  }


}

// Polygon Mapping Helpers
function vertice_list_to_string(vertices: Vector2D[]) {
  let vertice_string = "";
  for (const vertice of vertices) {
    vertice_string += `${vertice.x},${vertice.y} `;
  }
  return vertice_string;
}

function getNGonVertices(n_sides: number): Vector2D[] {
  if (!Number.isInteger(n_sides) || n_sides < 3) {
    throw new Error("regular polygon must have n integer sides greater or equal to 3");
  }

  const delta_angle: number = (2 * Math.PI) / n_sides;
  const rotation_matrice: Matrice2D = Matrice2D.createRotationMatrice(delta_angle);

  const vertices: Vector2D[] = [];
  let current_vertice: Vector2D = new Vector2D([1, 0]);
  for (let i_side = 0; i_side < n_sides; i_side++) {
    vertices.push(current_vertice);
    current_vertice = rotation_matrice.applyToVector(current_vertice);
  }

  return vertices;
}
