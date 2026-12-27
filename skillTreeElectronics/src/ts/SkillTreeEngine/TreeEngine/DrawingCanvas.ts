import * as CanvasObject from "./CanvasObject";
const svgNS = "http://www.w3.org/2000/svg";



/** An engine-like class that turns any non-zero dimension element into a drawable svg canvas */
export class DrawingCanvas {
  _canvas_objects: Set<CanvasObject.CanvasObject> = new Set<CanvasObject.CanvasObject>;
  _svg_canvas: SVGSVGElement;
  containerDom: HTMLElement;

  constructor(container_element: HTMLElement) {
    this.containerDom = container_element;
    this._svg_canvas = document.createElementNS(svgNS, "svg");

    // Set svg world canvas to adapt to parent size
    Object.assign(this._svg_canvas.style, {
      height: "100%",
      width: "100%",
      overflow: "visible",
    });

    // set svg viewbox to scale as desired
    this._svg_canvas.setAttribute('viewBox', "-250 -250 500 500")

    container_element.appendChild(this._svg_canvas);
  }

  addObject(object: CanvasObject.CanvasObject) {
    this._canvas_objects.add(object);
    this._svg_canvas.appendChild(object.domElement);
  }

  get domElement(): SVGSVGElement {
    return this._svg_canvas
    
  }

  /* Destroys all elements within the drawing class and clears objects from memory */
  destroy() {
    this._canvas_objects.forEach(canvasObject=> {
      canvasObject.destroy();
      this._canvas_objects.delete(canvasObject);
    })
  }
}
