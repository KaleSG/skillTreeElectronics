// Universal Interfaces
export type NodeId = string;

/** An index of nodes based on their ids for rapid lookup
 * validation:
 * 1. No nodes can have an empty id
 * 2. All nodes must have at least 1 non-empty requisite set
 *  2.1. All requisite nodes must exist in the NodeIndex
 * 3. No loops can exist within the index
 */
export type NodeIndex = Record<NodeId,SkillTreeNode>

// Enforce id names

export const SkillTreeNodeIndex: NodeIndex = {};

export interface SkillTreeNode {
    title: string,
    id: NodeId,
    source: string;
    description: string;
    layer: number
    tags?: string[]
    requisite_ids: Set<Set<NodeId>>;
    unlock_ids: Set<NodeId>;
    root: boolean
}

