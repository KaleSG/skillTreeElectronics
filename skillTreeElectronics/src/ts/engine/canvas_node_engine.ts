import { drawNodeOnCanvas, drawLineOnCanvas, node_height, node_width } from "./draw";

// critical classes
export const node_title_class: string = "node_title";
export const node_line_class: string = "skill-tree-line";
export const node_line_active_class: string = "unlock";
export const node_class: string = "node";
export const node_unlocks_class: string = "unlocks";
export const node_prior_class: string = "prior";

//attribute names
export const node_id_attribute_tag = "node-id";

type node_id = string;

interface coordinate {
  x: number;
  y: number;
}

interface CanvasNode {
  node_title: string;
  id: node_id;
  next_nodes: node_id[];
  prior_nodes: node_id[]; // This shouldnt be initialized manully, validateNodeArray takes care of this. probably wrap in a constructor later for validation.
  position?: coordinate | undefined;
  node_element?: HTMLElement | null;
  next_edges: SVGLineElement[];
  prior_edges: SVGLineElement[];
  layer: number;
}

// String Params
export const worldRootNodeId: node_id = "worldroot";

/** validates no-missing-children and initializes parent nodes */
function validateNoMissingChildren(node_by_id: Record<node_id, CanvasNode>) {
  // Update prior_nodes from next_nodes; Throws error when a node references a non-existant next_node
  // This basically checks whether any node tries to mark a node as a next-step option but it doesnt exist.
  const all_node_ids: node_id[] = Object.keys(node_by_id);
  const referenced_non_existant_nodes: Record<node_id, node_id[]> = {};

  Object.values(node_by_id).forEach((node) => {
    // Add current node as parent to any indicated children node
    node.next_nodes.forEach((next_node_id) => {
      if (all_node_ids.includes(next_node_id)) {
        node_by_id[next_node_id].prior_nodes.push(node.id);
      } else {
        // Track non-existant nodes for detailed error output
        if (!Object.keys(referenced_non_existant_nodes).includes(node.id)) {
          referenced_non_existant_nodes[node.id] = [next_node_id];
        } else {
          referenced_non_existant_nodes[node.id].push(next_node_id);
        }
      }
    });
  });

  // Error if any non_existant_nodes were referenced.
  if (Object.keys(referenced_non_existant_nodes).length !== 0) {
    let buildErrorString = "`Cannot initialize canvas node array. Some nodes reference non-existing children:`\n";
    Object.entries(referenced_non_existant_nodes).forEach(([node_id, next_node_ids]) => {
      buildErrorString = buildErrorString.concat(`${node_id}: [${next_node_ids}]\n`);
    });

    throw new Error(buildErrorString);
  }
}

/**  Returns true if an id is valid, false otherwise.
 * Conditions for validity:
 * - all characters must be alphabetic lowercase (No special character, numbers, or spaces)
 */

/** Validates that all nodes in collection have valid ids; */
function validateNodeIds(node_by_id: Record<node_id, CanvasNode>) {
  function isIdValid(node_id: node_id): boolean {
    return /^[a-z]+$/.test(node_id);
  }
  // Validate ids
  const invalid_ids: node_id[] = Object.keys(node_by_id).filter((node_id) => {
    return !isIdValid(node_id);
  });

  if (invalid_ids.length !== 0) {
    let errorString = `canvas_node_engine.ts: cannot initialize canvas nodes, the following ids are invalid:\n`;
    errorString = errorString.concat(`{${invalid_ids}}`);

    throw new Error(errorString);
  }
}

/** Validates that no nodes except for the world root have 0 parents */
function validateNoOrphans(node_by_id: Record<node_id, CanvasNode>) {
  const orphaned_node_ids: node_id[] = [];

  Object.values(node_by_id).forEach((node) => {
    if (node.prior_nodes.length == 0 && node.id !== worldRootNodeId) {
      orphaned_node_ids.push(node.id);
    }
  });

  if (orphaned_node_ids.length !== 0) {
    throw new Error(
      `canvas_node_engine.ts: cannot validate nodes; the follow node ids are orphans:\n [${orphaned_node_ids}]`,
    );
  }
}

/**  Takes list of canvas nodes and reindexed nodes by id inside passed node_by_id array;
 *   Throws error if any node_ids are repeated; Throws error if no Root exists
 */
function validateAndBuildNodesById(canvas_nodes: CanvasNode[], node_by_id: Record<node_id, CanvasNode>) {
  const duplicateIdOcurrences: Record<node_id, number> = {};
  let hasWorldRoot: boolean = false;

  canvas_nodes.forEach((node) => {
    if (Object.hasOwn(node_by_id, node.id)) {
      if (Object.hasOwn(duplicateIdOcurrences, node.id)) {
        duplicateIdOcurrences[node.id] = duplicateIdOcurrences[node.id] + 1;
      } else {
        duplicateIdOcurrences[node.id] = 2;
      }
    } else {
      node_by_id[node.id] = node;
      if (node.id == worldRootNodeId) {
        hasWorldRoot = true;
      }
    }
  });

  if (!hasWorldRoot) {
    throw new Error(
      `canvas_node_engine.ts: Cannot initialize node array; no world root node with id: ${worldRootNodeId} exists.`,
    );
  }
  if (Object.entries(duplicateIdOcurrences).length !== 0) {
    let errorString = `canvas_node_engine.ts: cannot initialize nodes, duplicate id's found:n\n`;
    Object.entries(duplicateIdOcurrences).forEach(([node_id, count]) => {
      errorString = errorString.concat(`{${node_id}: ${count}}\n`);
    });

    throw new Error(errorString);
  }
}

/** Validate that no loops occur through node array + assigns layer number */
function validateNoLoops(node_by_id: Record<node_id, CanvasNode>) {
  const rootNode = node_by_id[worldRootNodeId];

  const nextTraversalQueue: CanvasNode[][] = [];

  const loops_found: CanvasNode[][] = [];

  // Initialize first traversal Queue setup for root node next nodes
  for (const child_node_id of rootNode.next_nodes) {
    const child_node: CanvasNode = node_by_id[child_node_id];
    nextTraversalQueue.push([rootNode, child_node]);
  }
  // Loop through all traversal paths until every path has no more next nodes left or results in a loop.
  while (nextTraversalQueue.length !== 0) {
    const current_traversal: CanvasNode[] | undefined = nextTraversalQueue.pop();
    if (current_traversal !== undefined) {
      // idk why this would ever be undefined, conditioning quite literally disallows it.
      let currentNode: CanvasNode | undefined = current_traversal.at(-1);
      if (currentNode !== undefined) {
        // Check if loop exists within current traversal
        if (current_traversal.filter((node) => node === currentNode).length > 1) {
          loops_found.push(current_traversal);
        } else {
          //if no loop exists, continue searching next_nodes

          // assings node to layer based on its maximum path length.
          currentNode.layer = Math.max(currentNode.layer,current_traversal.length - 1);

          for (const child_node_id of currentNode.next_nodes) {
            nextTraversalQueue.push(current_traversal.concat(node_by_id[child_node_id]));
          }
        }
      }
    }
  }
  if (loops_found.length !== 0) {
    let errorString = `canvas_node_engine.ts: cannot initialize node canvas; there are currently ${loops_found.length} loops that must be resolved\n`;

    for (const loop of loops_found) {
      const loopIds: node_id[] = loop.map((node) => node.id);

      errorString = errorString.concat(`{${loopIds}}\n`);
    }

    throw new Error(errorString);
  }
}

/* Fully validates a node array for display*/
function validateNodeArray(canvas_nodes: CanvasNode[]): Record<node_id, CanvasNode> {
  const node_by_id: Record<node_id, CanvasNode> = {};

  // Create node_by_id table
  validateAndBuildNodesById(canvas_nodes, node_by_id); // loads reverse-index and throws error if multiple nodes have the same index.
  validateNodeIds(node_by_id); // ensure no nodes are badly formatted
  validateNoMissingChildren(node_by_id); // errors if any nodes have non-existant children + and adds parents to each node
  validateNoOrphans(node_by_id); // errors if any processed nodes have no parents (except for the world root)

  validateNoLoops(node_by_id);

  return node_by_id;
}

// Creates new CanvasNode interface object from title, id, and next_node id's. prior_nodes are generated in validation to ensure linearity.
function createCanvasNodeMetadata(title: string, id: node_id, next_nodes: node_id[]): CanvasNode {
  return {
    node_title: title,
    id: id,
    next_nodes: next_nodes,
    prior_nodes: [],
    next_edges: [],
    prior_edges: [],
    layer: 0,
  };
}

/** creates an array of all node paths from root to the target node given a node_by_id record. */
function getPathsFromRoot(target_node: CanvasNode, node_by_id: Record<node_id, CanvasNode>): CanvasNode[][] {
  const pathsFromRoot: CanvasNode[][] = [];
  if (target_node.id == worldRootNodeId) return [[target_node]]; // just return one path of itself if the hovered node is just the root itself.

  const traversalPaths: CanvasNode[][] = [];

  // initialize first prior_nodes
  for (const prior_node_id of target_node.prior_nodes) {
    const prior_node: CanvasNode = node_by_id[prior_node_id];
    traversalPaths.push([prior_node, target_node]);
  }

  while (traversalPaths.length !== 0) {
    const currentPath: CanvasNode[] | undefined = traversalPaths.pop();
    if (currentPath !== undefined) {
      const currentNode: CanvasNode | undefined = currentPath.at(0);

      if (currentNode !== undefined) {
        if (currentNode.id == worldRootNodeId) {
          pathsFromRoot.push(currentPath);
        } else {
          for (const prior_node_id of currentNode.prior_nodes) {
            const prior_node: CanvasNode = node_by_id[prior_node_id];
            traversalPaths.push([prior_node, ...currentPath]);
          }
        }
      }
    }
  }

  return pathsFromRoot;
}

// Load nodes onto canvas from interface
function loadNodesOntoCanvas(canvas_nodes: CanvasNode[], canvas: HTMLElement | null): Record<node_id, CanvasNode> {
  if (canvas === null) {
    throw new Error("Passed Canvas Object is Null");
  }

  const node_by_id: Record<node_id, CanvasNode> = validateNodeArray(canvas_nodes);

  // Construct nodes by layer
  const nodes_by_layer: Record<number, CanvasNode[]> = {};
  Object.values(node_by_id).forEach((node) => {
    if (Object.hasOwn(nodes_by_layer, node.layer)) {
      nodes_by_layer[node.layer].push(node);
    } else {
      nodes_by_layer[node.layer] = [node];
    }
  });

  

  // Draw Nodes + assigns node-ids
  Object.values(nodes_by_layer).forEach(( layer_nodes,layer_index) => {

    // Determine coordinate constants
    const x_start: number = 0;
    const x_margin: number = node_width;
    const x_offset:number = x_margin+node_width;

    const y_margin: number = node_height/2;
    const y_offset: number = node_height + y_margin;
    const layer_center_distance: number = (node_height+x_margin)*(layer_nodes.length - 1);
    const y_start = -layer_center_distance/2;



    layer_nodes.forEach((node,node_index) => {
      node.position = { x: x_start + x_offset*layer_index, y:  y_start + y_offset*node_index};
      const drawnNode: HTMLElement | null = drawNodeOnCanvas(node.position.x, node.position.y, canvas, node.node_title);
      drawnNode?.setAttribute(node_id_attribute_tag, node.id);
      node.node_element = drawnNode;
    });
  });

  //Draw Edges
  Object.values(node_by_id).forEach((node) => {
    for (const next_node_id of node.next_nodes) {
      const next_node = node_by_id[next_node_id];
      if (node.position !== undefined && next_node.position !== undefined) {
        const next_edge = drawLineOnCanvas(
          node.position?.x,
          node.position?.y,
          next_node.position?.x,
          next_node.position?.y,
          canvas,
        );
        node.next_edges.push(next_edge);
        next_node.prior_edges.push(next_edge);
      }
    }
  });

  // setup node_hover handler using canvas as event listener
  
  //over
  canvas?.addEventListener("mouseover", (event) => {
    const target = event.target;

    if (target instanceof HTMLElement) {
      if (target.hasAttribute(node_id_attribute_tag)) {
        // get node data from node_id
        const node_attribute_id: node_id | null = target.getAttribute(node_id_attribute_tag);

        if (node_attribute_id !== null) {
          const node_data: CanvasNode = node_by_id[node_attribute_id];

          // next-edge highlighting
          node_data.next_edges.forEach((edge) => {
            edge.classList.add(node_line_active_class);
          });

          //next-node highlighting
          node_data.next_nodes.forEach((node_id) => {
            node_by_id[node_id].node_element?.classList.add(node_unlocks_class);
          });

          // from root path acquire
          const pathsFromRoot: CanvasNode[][] = getPathsFromRoot(node_data, node_by_id);
          const prior_path_nodes: CanvasNode[] = [];

          pathsFromRoot.forEach((pathFromRoot) => {
            pathFromRoot.forEach((node) => {
              prior_path_nodes.push(node);
            });
          });

          console.log(prior_path_nodes);
          prior_path_nodes.forEach((node) => {
            if (node.id !== node_data.id) {
              node.node_element?.classList.add(node_prior_class);
            }

            node.prior_edges.forEach((prior_edge) => {
              prior_edge.classList.add(node_prior_class);
            });
          });
        }
      }
    }
  });

  //out
  canvas?.addEventListener("mouseout", (event) => {
    const target = event.target;

    if (target instanceof HTMLElement) {
      if (target.hasAttribute(node_id_attribute_tag)) {
        // get node data from node_id
        const node_attribute_id: node_id | null = target.getAttribute(node_id_attribute_tag);

        if (node_attribute_id !== null) {
          const node_data: CanvasNode = node_by_id[node_attribute_id];

          node_data.next_edges.forEach((edge) => {
            edge.classList.remove(node_line_active_class);
          });

          //next-node highlighting
          node_data.next_nodes.forEach((node_id) => {
            node_by_id[node_id].node_element?.classList.remove(node_unlocks_class);
          });

          //prior-node dehighlight:
          const pathsFromRoot: CanvasNode[][] = getPathsFromRoot(node_data, node_by_id);
          const prior_path_nodes: Set<CanvasNode> = new Set<CanvasNode>();

          pathsFromRoot.forEach((pathFromRoot) => {
            pathFromRoot.forEach((node) => {
              prior_path_nodes.add(node);
            });
          });

          prior_path_nodes.forEach((node) => {
            node.node_element?.classList.remove(node_prior_class);

            node.prior_edges.forEach((last_edge) => {
              last_edge.classList.remove(node_prior_class);
            });
          });
        }
      }
    }
  });

  return node_by_id;
}

const nodeArray = [
  // Layer 0
  createCanvasNodeMetadata("Welcome to skillTree\nElectronics", worldRootNodeId, ["charge", "voltage", "current"]),

  // Layer 1
  createCanvasNodeMetadata("Charge", "charge", ["capacitance", "signalintegrity"]),
  createCanvasNodeMetadata("Voltage", "voltage", ["resistance", "capacitance", "feedback"]),
  createCanvasNodeMetadata("Current", "current", ["resistance", "inductance", "impedance"]),

  // Layer 2
  createCanvasNodeMetadata("Resistance", "resistance", ["ohmslaw", "thermal", "rccircuit", "rlcircuit"]),
  createCanvasNodeMetadata("Capacitance", "capacitance", ["rccircuit", "lccircuit"]),
  createCanvasNodeMetadata("Inductance", "inductance", ["rlcircuit", "lccircuit"]),

  // Layer 3
  createCanvasNodeMetadata("Ohm's Law", "ohmslaw", ["kirchhoff", "voltagedivider"]),
  createCanvasNodeMetadata("Thermal Calculation", "thermal", []),
  createCanvasNodeMetadata("RC Circuits", "rccircuit", ["timeconstant"]),
  createCanvasNodeMetadata("RL Circuits", "rlcircuit", ["timeconstant", "resonance"]),
  createCanvasNodeMetadata("LC Circuits", "lccircuit", ["resonance"]),

  // Layer 4
  createCanvasNodeMetadata("Kirchhoff's Laws", "kirchhoff", ["nodalanalysis", "thevenin"]),
  createCanvasNodeMetadata("Voltage Dividers", "voltagedivider", ["nodalanalysis", "thevenin"]),
  createCanvasNodeMetadata("Time Constants", "timeconstant", ["filters"]),
  createCanvasNodeMetadata("Resonance", "resonance", ["filters"]),

  // Layer 5
  createCanvasNodeMetadata("Nodal Analysis", "nodalanalysis", []),
  createCanvasNodeMetadata("Thevenin Equivalents", "thevenin", []),
  createCanvasNodeMetadata("Filters", "filters", ["bodeplot"]),

  // Layer 6
  createCanvasNodeMetadata("Bode Plots", "bodeplot", ["impedance", "feedback", "signalintegrity"]),

  // Layer 7: priors are one layer-1 node AND the last layer's bodeplot
  createCanvasNodeMetadata("Impedance", "impedance", []),            // current + bodeplot
  createCanvasNodeMetadata("Feedback & Stability", "feedback", []),  // voltage + bodeplot
  createCanvasNodeMetadata("Signal Integrity", "signalintegrity", []), // charge + bodeplot
];

loadNodesOntoCanvas(nodeArray, document.getElementById("skiltree-content-frame"));
