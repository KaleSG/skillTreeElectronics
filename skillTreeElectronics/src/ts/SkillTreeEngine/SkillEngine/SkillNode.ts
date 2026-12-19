/** Takes raw skill-nodes to build DAG tree  */
/** (this is supposed to run on the server during compile) */

import { styleText } from "node:util";
import type { NodeId } from "../SkillTreeEngine";

type SkillNodeCollection = SkillNode[];
type SkillNodeIndex = Record<NodeId, SkillNode>;

interface SkillNode {
  id: NodeId;
  source: string;
  requisite_ids: Set<Set<NodeId>>;
  root: boolean;
}

function buildValidatedIndexFromCollection(collection: SkillNodeCollection) {
  validateCollectionPhaseOne(collection);

  const node_index: SkillNodeIndex = buildSkillNodeIndex(collection);
  validateRequisiteExistance(node_index);

  return node_index;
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
  collection.forEach((node) => {
    validateId(node);
    validateSource(node);
    validateRequisiteIds(node);
  });

  validateNoIdRepeat(collection);
}

/**Id Requirements:
 * 1. non-empty (greater than 3 characters)
 * 2. purely alphanumeric/lowercase and no-space characters
 */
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

function validateId(skillNode: SkillNode) {
  const id = skillNode.id;
  if (id.length == 0) {
    throw new Error(`Cannot initialize SkillNode, id must be non-zero, '${id}' was passed.`);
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
        skillNode.requisite_ids.forEach(requisite_set=>{
                if (requisite_set.size == 0) {
                        throw new Error("empty requisite subset; cannot initialize");
                }
        })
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
function validateRequisiteExistance(index: SkillNodeIndex) {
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
