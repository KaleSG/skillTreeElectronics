/** Takes raw skill-nodes to build DAG tree  */
/** (this is supposed to run on the server during compile) */

import { styleText } from "node:util";
import type { NodeId } from "../SkillTreeEngine";

export type { SkillNode, SkillNodeCollection, SkillNodeIndex };
export { buildValidatedSkillNodeIndexFromCollection };

type SkillNodeCollection = SkillNode[];
type SkillNodeIndex = Record<NodeId, SkillNode>;

interface SkillNode {
  id: NodeId;
  source: string;
  requisite_ids: Set<Set<NodeId>>;
  unlock_ids: Set<NodeId>;
  root: boolean;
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
  const root: SkillNode = node_index["root"];

  const visitedIds: Set<NodeId> = new Set<NodeId>();
  const remainingTraces: SkillNode[][] = [[root]];

  const foundLoops: SkillNode[][] = [];

  while (remainingTraces.length !== 0) {
    const currentTrace: SkillNode[] | undefined = remainingTraces.pop();
    const latest_node = currentTrace?.at(-1);

    if (currentTrace !== undefined && latest_node !== undefined) {
      visitedIds.add(latest_node.id);

      latest_node.unlock_ids.forEach((unlock_id) => {
        const next_unlock = node_index[unlock_id];

        if (!currentTrace.includes(next_unlock)) {
          remainingTraces.push([...currentTrace, next_unlock]);
        } else {
          foundLoops.push([...currentTrace, next_unlock]);
        }
      });
    }
  }

  if (foundLoops.length !== 0) {
    console.warn(
      styleText(
        "yellow",
        `Cannot initialize collection as Skilltree, loops found in the follow pathways from root:\n ${foundLoops.map((t) => "  " + t.map((n) => n.id).join(" -> ")).join("\n")}`,
      ),
    );

    throw new Error("Loops in passed index. Cannot initialize skill tree.");
  }

  // check if all nodes in node_index were visited at least once4
  const missed_ids = Object.keys(node_index).filter((id) => {
    return !visitedIds.has(id);
  });

  if (missed_ids.length !== 0) {
    console.warn(
      styleText("yellow", `Cannot Initialize Collection as SkillTree, Some ids have no viable path:\n${missed_ids}`),
    );

    throw new Error("Path does not exist for all nodes in collection.");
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
    validateSource(node);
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
    if (indexed_roots[0].id != "root") {
      throw new Error("Root Node must have id 'root'");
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

/** Source Requirements:
 * 1. If non-empty, source must exist;
 *  - flag if source is empty, error if source doesn't exist.
 * 2. If source exists, must have the following:
 *  - 2.1. non-empty title
 *  - 2.2. non-empty description
 */
function validateSource(SkillNode: SkillNode) {
  console.warn("validate source function not implemented");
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
