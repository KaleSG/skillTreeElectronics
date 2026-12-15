import type { Vector } from "./Vector";

const svgNS = "http://www.w3.org/2000/svg";

// objects
class Line {
  dom_element: SVGLineElement;
  _x0: Vector;
  _x1: Vector;

  constructor(x1: Vector, x2: Vector) {
    this._x0 = x1;
    this._x1 = x2;
    this.dom_element = document.createElementNS(svgNS, "line");
  }

  update() {
    this.dom_element.setAttribute("x1", this._x0.x.toString());
    this.dom_element.setAttribute("y1", this._x0.y.toString());
    this.dom_element.setAttribute("x2", this._x1.x.toString());

    this.dom_element.setAttribute("y1", this._x1.y.toString());
  }
}
