import { record } from "astro:schema";
import { drawNodeOnCanvas, drawLineOnCanvas, node_height, node_width } from "./draw";
import { tr } from "zod/locales";

// critical classes
export const node_title_class: string = "node_title";
export const node_line_class: string = "skill-tree-line";
export const node_line_unlocks_class: string = "unlock";
export const node_class: string = "node";
export const node_unlocks_class: string = "unlocks";
export const prior_class: string = "prior";

//attribute names
export const node_id_attribute_tag = "node-id";

// id standardization
const dummynode_id_scheme = "dummynode_%s"; // Where %s is the given dummynode id.

type node_id = string;

interface Coordinate {
  x: number;
  y: number;
}

interface GraphicalEdge {
  from: CanvasNode;
  to: CanvasNode;
  dom_element: SVGLineElement;
}

interface CanvasNode {
  node_title: string;
  id: node_id;
  next_nodes: node_id[];
  prior_nodes: node_id[]; // This shouldnt be initialized manully, validateNodeArray takes care of this. probably wrap in a constructor later for validation.
  position?: Coordinate | undefined;
  node_element?: HTMLElement | null;
  next_edges: GraphicalEdge[];
  prior_edges: GraphicalEdge[];
  dummy: boolean;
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
          currentNode.layer = Math.max(currentNode.layer, current_traversal.length - 1);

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
    dummy: false,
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

  // vertices are the visual abstraction of nodes to include dummies for graph representation, not actual data. accessing nodal relationships should exclusively use node_by_id.
  const vertice_by_layer: Record<number, CanvasNode[]> = {};

  //initialize graphical nodes by layer from reverse indexing node by layer
  Object.values(node_by_id).forEach((node) => {
    if (Object.hasOwn(vertice_by_layer, node.layer)) {
      vertice_by_layer[node.layer].push({ ...node });
    } else {
      vertice_by_layer[node.layer] = [{ ...node }];
    }
  });

  // create id-index from layer-index
  const vertice_by_id: Record<node_id, CanvasNode> = {};

  Object.values(vertice_by_layer).forEach((vertice_layer) => {
    vertice_layer.forEach((vertice) => {
      vertice_by_id[vertice.id] = vertice;
    });
  });

  /** Creates a dummy vertice for visual representation purposes  */
  function createDummyVertice(id_index: number, prior_node_id: node_id, next_node_id: node_id, layer: number) {
    const new_dummy: CanvasNode = {
      node_title: "dummy_node",
      id: dummynode_id_scheme.replace("%s", id_index.toString()),
      next_nodes: [next_node_id],
      prior_nodes: [prior_node_id],
      next_edges: [],
      prior_edges: [],
      dummy: true,
      layer: layer,
    };
    return new_dummy;
  }

  // create dummy vertices from vertices with next-edges that cross multiple layers
  /** 1. select target start node
   *  2. select target end node
   *  3. sever conncetion between start and end
   *  4. insert first and last dummy node and attach to start and end node
   *  5. iterate through remaining path inbetween first and last dummy node and connect between them
   * 6. add each created node to corresponding layer on verticy_by_layer
   */

//   const dummies_to_add_by_layer: Record<number, CanvasNode[]> = {};

//   let dummy_id_index_count = 0;
//   Object.entries(vertice_by_layer).forEach(([layer_index_string, layer_vertices]) => {
//     const layer_index = Number(layer_index_string);
//     // 1. select target start node
//     layer_vertices.forEach((target_start_vertice) => {
//       // 2. select target end node
//       const target_end_vertice_ids = target_start_vertice.next_nodes.filter((target_end_vertice_id) => {
//         return vertice_by_id[target_end_vertice_id].layer > layer_index + 1;
//       });

//       target_end_vertice_ids.forEach((target_end_vertice_id) => {
//         const target_end_vertice: CanvasNode = vertice_by_id[target_end_vertice_id];

//         // 3. sever connection between start and end nodes
//         target_start_vertice.next_nodes.splice(target_start_vertice.next_nodes.indexOf(target_end_vertice_id),1); //disconnects target_start from target_end
//         target_end_vertice.prior_nodes.splice(target_end_vertice.prior_nodes.indexOf(target_start_vertice.id),1); // disconnects target_end from target_start

//         // determine interpolation layers
//         const start_layer: number = target_start_vertice.layer + 1;
//         const end_layer: number = target_end_vertice.layer - 1;

//         const total_dummies: number = end_layer - start_layer + 1;

//         // 4. connect start and end dummy nodes
//         const start_dummy_id_index = dummy_id_index_count;
//         const end_dummy_id_index = dummy_id_index_count + total_dummies - 1;

//         const start_dummy: CanvasNode = createDummyVertice(
//           start_dummy_id_index,
//           target_start_vertice.id,
//           dummynode_id_scheme.replace("%s", (start_dummy_id_index + 1).toString()),
//           start_layer,
//         );

//         const end_dummy: CanvasNode = createDummyVertice(
//           end_dummy_id_index,
//           dummynode_id_scheme.replace("%s", (end_dummy_id_index - 1).toString()),
//           target_end_vertice.id,
//           end_layer,
//         );

//         target_start_vertice.next_nodes.push(start_dummy.id);
//         target_end_vertice.prior_nodes.push(end_dummy.id);

//         if (dummies_to_add_by_layer[start_dummy.layer] !== undefined) {
//           dummies_to_add_by_layer[start_dummy.layer].push(start_dummy);
//         } else {
//           dummies_to_add_by_layer[start_dummy.layer] = [start_dummy];
//         }

//         if (dummies_to_add_by_layer[end_dummy.layer] !== undefined) {
//           dummies_to_add_by_layer[end_dummy.layer].push(end_dummy);
//         } else {
//           dummies_to_add_by_layer[end_dummy.layer] = [end_dummy];
//         }

//         for (let dummy_layer = start_layer + 1; dummy_layer < end_layer; dummy_layer++) {
//           const inter_dummy_index = dummy_layer - (start_layer + 1);
//           const inter_dummy_id = start_dummy_id_index + 1 + inter_dummy_index;

//           const prior_node_id = dummynode_id_scheme.replace("%s", (inter_dummy_id - 1).toString());
//           const next_node_id = dummynode_id_scheme.replace("%s", (inter_dummy_id + 1).toString());

//           const inter_vertice = createDummyVertice(
//             inter_dummy_id,
//             prior_node_id,
//             next_node_id,
//             start_layer + inter_dummy_index,
//           );

//           if (dummies_to_add_by_layer[dummy_layer] === undefined) {
//             dummies_to_add_by_layer[dummy_layer] = [inter_vertice];
//           } else {
//             dummies_to_add_by_layer[dummy_layer].push(inter_vertice);
//           }
//         }

//         dummy_id_index_count += total_dummies;
//       });
//     });
//   });

//   Object.keys(dummies_to_add_by_layer).forEach(vertice_layer=>{
//     dummies_to_add_by_layer[Number(vertice_layer)].forEach(vertice=>{
// vertice_by_id[vertice.id] = vertice;
//       vertice_by_layer[Number(vertice_layer)].push(vertice);
//     })
//   })

  console.log(vertice_by_id);

  // Draw Nodes + assigns node-ids
  Object.values(vertice_by_layer).forEach((layer_vertices, layer_index) => {
    // Determine coordinate constants
    const x_start: number = 0;
    const x_margin: number = node_width;
    const x_offset: number = x_margin + node_width;

    const y_margin: number = node_height / 2;
    const y_offset: number = node_height + y_margin;
    const layer_center_distance: number = (node_height + x_margin) * (layer_vertices.length - 1);
    const y_start = -layer_center_distance / 2;

    // rank layer_nodes by connections # of connections to non-dummy nodes in next layer
    layer_vertices.forEach((node, node_index) => {
      node.position = { x: x_start + x_offset * layer_index, y: y_start + y_offset * node_index };

      //skip drawing dummy nodes
      if (node.dummy) return;
      const drawnNode: HTMLElement | null = drawNodeOnCanvas(node.position.x, node.position.y, canvas, node.node_title);
      drawnNode?.setAttribute(node_id_attribute_tag, node.id);
      node.node_element = drawnNode;
    });
  });

  //Draw Edges
  Object.values(vertice_by_layer).forEach((layer) => {
    layer.forEach((node) => {
      for (const next_node_id of node.next_nodes) {
        const next_node = vertice_by_id[next_node_id];
        if (node.position !== undefined && next_node.position !== undefined) {
          const next_edge = drawLineOnCanvas(
            node.position?.x,
            node.position?.y,
            next_node.position?.x,
            next_node.position?.y,
            canvas,
          );

          const graphicalEdge: GraphicalEdge = { from: node, to: next_node, dom_element: next_edge };

          node.next_edges.push(graphicalEdge);
          next_node.prior_edges.push(graphicalEdge);
        }
      }
    });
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
          const node_data: CanvasNode = vertice_by_id[node_attribute_id];

          //next-node highlighting (rejects dummy nodes) + next-node edge highlighting (includes dummy-nodes)
          node_data.next_edges.forEach((next_edge) => {
            let next_node = next_edge.to;
            next_edge.dom_element.classList.add(node_line_unlocks_class);

            //skips through dummy nodes until end is reached
            while (next_node.dummy == true) {
              next_node.next_edges[0].dom_element.classList.add(node_line_unlocks_class);

              const next_node_id = next_node.next_nodes[0];
              next_node = vertice_by_id[next_node_id];
            }

            next_node.node_element?.classList.add(node_unlocks_class);
          });

          // from root path acquire
          const pathsFromRoot: CanvasNode[][] = getPathsFromRoot(node_data, vertice_by_id);
          const prior_path_nodes: CanvasNode[] = [];

          pathsFromRoot.forEach((pathFromRoot) => {
            pathFromRoot.forEach((node) => {
              prior_path_nodes.push(node);
            });
          });

          prior_path_nodes.forEach((node) => {
            if (node.id !== node_data.id && !node.dummy) {
              node.node_element?.classList.add(prior_class);
            }

            node.prior_edges.forEach((prior_edge) => {
              prior_edge.dom_element.classList.add(prior_class);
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
          const node_data: CanvasNode = vertice_by_id[node_attribute_id];

          node_data.next_edges.forEach((edge) => {
            edge.dom_element.classList.remove(node_line_unlocks_class);
          });

          //next-node highlighting (rejects dummy nodes) + next-node edge highlighting (includes dummy-nodes)
          node_data.next_edges.forEach((next_edge) => {
            let next_node = next_edge.to;
            next_edge.dom_element.classList.remove(node_line_unlocks_class);

            //skips through dummy nodes until end is reached
            while (next_node.dummy == true) {
              next_node.next_edges[0].dom_element.classList.remove(node_line_unlocks_class);

              const next_node_id = next_node.next_nodes[0];
              next_node = vertice_by_id[next_node_id];
            }

            next_node.node_element?.classList.remove(node_unlocks_class);
          });

          //prior-node dehighlight:
          const pathsFromRoot: CanvasNode[][] = getPathsFromRoot(node_data, vertice_by_id);
          const prior_path_nodes: Set<CanvasNode> = new Set<CanvasNode>();

          pathsFromRoot.forEach((pathFromRoot) => {
            pathFromRoot.forEach((node) => {
              prior_path_nodes.add(node);
            });
          });

          prior_path_nodes.forEach((node) => {
            if (!node.dummy) {
              node.node_element?.classList.remove(prior_class);
            }

            node.prior_edges.forEach((last_edge) => {
              last_edge.dom_element.classList.remove(prior_class);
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
  createCanvasNodeMetadata("Impedance", "impedance", []), // current + bodeplot
  createCanvasNodeMetadata("Feedback & Stability", "feedback", []), // voltage + bodeplot
  createCanvasNodeMetadata("Signal Integrity", "signalintegrity", []), // charge + bodeplot
];

loadNodesOntoCanvas(nodeArray, document.getElementById("skiltree-content-frame"));
