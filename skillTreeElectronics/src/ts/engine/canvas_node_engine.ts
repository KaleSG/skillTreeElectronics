import { drawNodeOnCanvas, drawLineOnCanvas } from "./draw";

type node_id = string;

export interface CanvasNode {
    node_title: string;
    id: node_id;
    next_node: node_id;
}

drawNodeOnCanvas(100, 100, document.getElementById("skiltree-content-frame"), "what the\nsigma");
drawLineOnCanvas(0, 0, 100, 100, document.getElementById("skiltree-content-frame"));

// Status Tracking
let loaded: boolean = false;

// Load nodes onto canvas from interface
function loadNodesOntoCanvas(canvas_nodes: CanvasNode[], canvas: HTMLElement | null) {
    if (canvas === null) {
        throw new Error("Passed Canvas Object is Null");
    }

    canvas_nodes.forEach((node)=> {
        
    })
}