/** Takes raw skill-nodes to build DAG tree  */
/** (this is supposed to run on the server during compile) */

/** Purpose Statement:
 * The Skill Graph Builder takes a complete collection of SkillNodes with the following predefined:
 * * id: must be unique for all nodes in the collection
 * * requisite_ids: A list of arrays containing SkillNodes, where each array is an equally valid 
 *                  satisfying requirement. At least one node in each array must be satisfied for
 *                  a node to be considered reachable
 *                      
 * * root: boolean representing whether the node is supposed to be the world root. Must
 *         be exactly 1 root in the collection
 * 
 * createValidatedIndex creates two objects: 
 *  1. A validated record of arrays of nodes indexed by an associated layer number where each array
 *     represents the nodes in that layer: SkillNodeLayerIndex
 *      - layer numbers are assigned based on the maximum directed-edge path that can
 *        be taken from the root to that node.
 *      - requisite-unlocks (or more commonly known as parent-child or last-next) relationships 
 *        are built from the defined requisited/parents
 * 
 *  2. A validated record of all nodes in the collection indexed by their ids>: SkillNodeIndex
 * 
 *  - createValidatedIndex's main purpose is to build a Directed Acyclic Graph from
 *    manually defined nodes that exclusively define the nodes that it directly requires
 */

import { styleText } from "node:util";
import type { NodeId } from "../SkillTreeEngine";

//Constants
const enforce_root_id = "root";

type SkillNodeCollection = SkillNode[];
type SkillNodeIndex = Record<NodeId, SkillNode>;
type SkillNodeLayerIndex = Record<number,SkillNode[]>

interface SkillNode {
  id: NodeId;
  requisite_ids: Set<Set<NodeId>>;
  unlock_ids: Set<NodeId>;
  layer: number;
  root: boolean;
}

function createValidatedLayerIndex(collection: SkillNodeCollection): SkillNodeLayerIndex {
  const nodesByLayer: Record<number, SkillNode[]> = {};

  const validatedIndex = buildValidatedSkillNodeIndexFromCollection(collection);
  

  const root = validatedIndex[enforce_root_id];
  Object.values(validatedIndex).forEach(node=>node.layer=0); // set all layers to 0 as default

  const remaining_nodes = [root];

  //loop through all paths and set each node to its highest layer
  while (remaining_nodes.length !== 0) {
    
    const next_check_nodes = [];

    while (remaining_nodes.length !== 0) {
      const currentNode = remaining_nodes.pop();
      if (currentNode !== undefined) {
        currentNode.unlock_ids.forEach(unlock_id=>{
          const unlockNode = validatedIndex[unlock_id];
          if (unlockNode.layer < currentNode.layer + 1) {
            unlockNode.layer = currentNode.layer + 1;
            
          }
        })
      }
    }
  }

  Object.values(validatedIndex).forEach(node=> {

    if ( nodesByLayer[node.layer] == undefined) {
      nodesByLayer[node.layer] = [];
    }
    nodesByLayer[node.layer].push(node)

  })

  return nodesByLayer;
}

function buildValidatedSkillNodeIndexFromCollection(collection: SkillNodeCollection): SkillNodeIndex {
  const time_start = performance.now();
  const validated_node_index: SkillNodeIndex = buildValidatedRequisiteIndexFromCollection(collection);

  buildSkillNodeUnlocks(validated_node_index); // gives unlock ids to nodes.

  validatePathsAndNoLoops(validated_node_index);
  const time_end = performance.now();

  console.log(`elapsed validate time: ${time_end - time_start}ms`);
  return validated_node_index;
}

/** no loop validation must occur after unlocks are built. */
// TO-DO: fix exonential time problem. come up with better pathfinding solution
function validatePathsAndNoLoops(node_index: SkillNodeIndex) {
  const root = node_index[enforce_root_id];

  const loopsById: Record<NodeId, NodeId[][]> = {};

  const paths_to_explore: SkillNode[][] = [[root]];
  const terminalsFound: Set<NodeId> = new Set<NodeId>();
  const visitedNodes: Set<NodeId> = new Set<NodeId>();

  while (paths_to_explore.length !== 0) {
    const currentPath = paths_to_explore.pop();
    if (currentPath != undefined) {
      const currentNode = currentPath.at(-1);
      if (currentNode !== undefined) {
        visitedNodes.add(currentNode.id);
        if (currentNode.unlock_ids.size == 0) {
          terminalsFound.add(currentNode.id); // <-- influences termination condition
          //end
        } else {
          const unterminatedUnlocks = currentNode.unlock_ids.difference(
            // <-- causes loop continuation
            currentNode.unlock_ids.intersection(terminalsFound),
          );

          if (unterminatedUnlocks.size == 0) {
            terminalsFound.add(currentNode.id);
          }

          unterminatedUnlocks.forEach((unlock_id) => {
            const unlock_node = node_index[unlock_id];
            if (currentPath.includes(unlock_node)) {
              // has loop => track and ignore for future, wouldve already been fully tracked.

              if (loopsById[unlock_id] == undefined) {
                loopsById[unlock_id] = [];
              }
              loopsById[unlock_id].push([
                ...currentPath.map((node) => node.id).slice(currentPath.indexOf(unlock_node)),
                unlock_id,
              ]);
            } else {
              paths_to_explore.push([...currentPath, unlock_node]);
            }
          });
        }
      }
    }
  }

  if (Object.entries(loopsById).length !== 0) {
    throw new Error(
      `Loops found in network, please correct: ${Object.entries(loopsById).map(([loop_start_node, loop_path]) => {
        return `${loop_start_node}: ${loop_path}`;
      })}`,
    );
  }

  const disconnectedNodes = Object.keys(node_index).filter((id) => !visitedNodes.has(id));

  if (disconnectedNodes.length !== 0) {
    throw new Error(`Cannot create node tree, disconnected nodes present: ${disconnectedNodes}`);
  }
}

function buildValidatedRequisiteIndexFromCollection(collection: SkillNodeCollection): SkillNodeIndex {
  validateCollectionPhaseOne(collection);

  const node_index: SkillNodeIndex = buildSkillNodeIndex(collection);
  validateRequisiteExistence(node_index);

  return node_index;
}

function buildSkillNodeUnlocks(forward_index: SkillNodeIndex): void {
  Object.entries(forward_index).forEach(([id, skillNode]) => {
    skillNode.requisite_ids.forEach((requiste_set) => {
      requiste_set.forEach((requisite_id) => {
        const requisiteNode = forward_index[requisite_id];
        requisiteNode.unlock_ids.add(id); // inverse relationship between id and requisite_id. requisite unlocks id.
      });
    });
  });
}

// Structuring Phases
// Validate: Phase 2

function buildSkillNodeIndex(collection: SkillNodeCollection): SkillNodeIndex {
  const index: Record<NodeId, SkillNode> = {};
  collection.forEach((node) => {
    index[node.id] = node;
  });
  return index;
}

//Validation Phases

//Phase 1: Immediate Issues with individual nodes (No dependency checks, iteration viable)

function validateCollectionPhaseOne(collection: SkillNodeCollection) {
  validateSingleRoot(collection);

  collection.forEach((node) => {
    validateId(node);
    validateRequisiteIds(node);
  });

  validateNoIdRepeat(collection);
}

/** Single Root Requirement */
function validateSingleRoot(collection: SkillNodeCollection) {
  const indexed_roots = collection.filter((skillNode) => {
    return skillNode.root;
  });
  if (indexed_roots.length !== 1) {
    throw new Error("Must be exactly 1 root in collection; requirement is not met.");
  } else {
    if (indexed_roots[0].id != enforce_root_id) {
      throw new Error(`Root Node must have id '${enforce_root_id}'`);
    }
  }
}

function validateNoIdRepeat(collection: SkillNodeCollection) {
  const visitedIds: Set<NodeId> = new Set<NodeId>();
  const repeatedIdCounts: Record<NodeId, number> = {};

  collection.forEach((node) => {
    if (visitedIds.has(node.id)) {
      if (repeatedIdCounts[node.id] == undefined) {
        repeatedIdCounts[node.id] = 2;
      } else {
        repeatedIdCounts[node.id] += 1;
      }
    } else {
      visitedIds.add(node.id);
    }
  });

  if (Object.entries(repeatedIdCounts).length !== 0) {
    console.warn(
      styleText(
        "yellow",
        `Repeated ids found in index. Cannot initialize until resolve. Repeats by count:\n ${Object.entries(repeatedIdCounts)}`,
      ),
    );
    throw new Error("Redundant Ids during tree initialization");
  }
}

/**Id Requirements:
 * 1. non-empty (greater than or equal to 3 characters)
 * 2. purely alphanumeric/lowercase and no-space characters
 */
function validateId(skillNode: SkillNode) {
  const id = skillNode.id;
  if (id.length < 3) {
    throw new Error(`Cannot initialize SkillNode, id must be atleast 3 chars, '${id}' was passed.`);
  }

  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(id)) {
    throw new Error(`Cannot initialize SkillNode, id does not meet all requirements:
                        id's must be:
                                1. non-empty
                                2. alphanumeric (or dash on non-start and non-end),
                                3. No spaces`);
  }
}

function validateRequisiteIds(skillNode: SkillNode) {
  skillNode.requisite_ids.forEach((requisite_set) => {
    if (requisite_set.size == 0) {
      throw new Error("empty requisite subset; cannot initialize");
    }
  });
  validateRootStatus(skillNode);
}

/** Root Sanity Check:
 * 1. If root is false, requisite_ids must be non-empty; error otherwise
 * 2. If root is true, requisite_ids must be empty; error otherwise
 */
function validateRootStatus(SkillNode: SkillNode) {
  if (!SkillNode.root && SkillNode.requisite_ids.size === 0) {
    throw new Error(`Non-Root SkillNode attempted to initialize with no requisite-ids: id: ${SkillNode.id}`);
  } else if (SkillNode.root && SkillNode.requisite_ids.size !== 0) {
    throw new Error(`Root SkillNode attempted to initialize with a requisited-id`);
  }
}

//Phase 2: Indexable Validation
function validateRequisiteExistence(index: SkillNodeIndex) {
  // invalid index format [InvalidNodeId, array of indexes that called it]
  const invalidIndexes: Record<NodeId, NodeId[]> = {};

  Object.entries(index).forEach(([id, skillNode]) => {
    skillNode.requisite_ids.forEach((requisite_id_set) => {
      requisite_id_set.forEach((requisiteId) => {
        if (index[requisiteId] == undefined) {
          if (invalidIndexes[requisiteId] !== undefined) {
            invalidIndexes[requisiteId].push(id);
          } else {
            invalidIndexes[requisiteId] = [id];
          }
        }
      });
    });
  });

  if (Object.entries(invalidIndexes).length !== 0) {
    console.warn(
      `Cannot initialize index, children nodes referefenced by skill nodes do not exist:\n ${Object.entries(invalidIndexes)}`,
    );
    throw new Error("Index error: nodes require non-existant nodes");
  }
}
