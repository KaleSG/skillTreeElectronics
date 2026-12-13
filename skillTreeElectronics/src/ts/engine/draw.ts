import { node_title_class, node_line_class, node_class } from "./canvas_node_engine";
// Global Objects
const svgNS = "http://www.w3.org/2000/svg";
const line_canvas_class: string = ".line_canvas";

// Constant Class Names

function drawHexagonOnCanvas(x: number, y: number, canvas: HTMLElement | null): HTMLElement | null {
  if (canvas === null) return null;
  const nodeElement: HTMLDivElement = document.createElement("div");
  nodeElement.classList.add(node_class);
  canvas?.appendChild(nodeElement);
  const nodeWidth = nodeElement.clientWidth;
  const nodeHeight = nodeElement.clientHeight;

  nodeElement.style.top = `${y - nodeHeight / 2}px`;
  nodeElement.style.left = `${x - nodeWidth / 2}px`;
  return nodeElement;
}

function initializeLineCanvas(canvas: HTMLElement | null): SVGSVGElement {
  const lineCanvas = document.createElementNS(svgNS, "svg");
  lineCanvas.classList.add("line_canvas");
  canvas?.appendChild(lineCanvas);
  return lineCanvas;
}



// Exports
export const node_width = 132;
export const node_height = node_width* (Math.cos(30*Math.PI/180));


export function drawLineOnCanvas(x_start: number, y_start: number, x_end: number, y_end: number, canvas: HTMLElement | null) {
  let lineCanvas: SVGSVGElement | null | undefined = canvas?.querySelector(line_canvas_class);
  if (lineCanvas === undefined || lineCanvas === null) {
    lineCanvas = initializeLineCanvas(canvas);
  }

  const line = document.createElementNS(svgNS, "line");
  line.setAttribute("x1", x_start.toString());
  line.setAttribute("y1", y_start.toString());
  line.setAttribute("x2", x_end.toString());
  line.setAttribute("y2", y_end.toString());
  line.classList.add(node_line_class);
  lineCanvas.appendChild(line);

  return line;
}

export function drawNodeOnCanvas(x: number, y: number, canvas: HTMLElement | null, title: string = "[default title]"): HTMLElement | null {
  const node: HTMLElement | null = drawHexagonOnCanvas(x, y, canvas);
  const titleSpan: HTMLElement = document.createElement("span");
  titleSpan.innerText = title;
  titleSpan.classList.add(node_title_class);
  node?.appendChild(titleSpan);
  return node;
}
