import path from "node:path";

export type node_type = "skill" | "categorical";

export type SkillNodeMetaData = {
  node_type: node_type;
  isRoot: boolean;

  id: string;
  title: string;
  description: string;
  filepath: string;

  postnodes: string[];
};

export type treeType = "world_tree" | "categorical_tree";

export type CategoricalNodeMetaData = SkillNodeMetaData & {
  roots: string[];
};

export class SkillNode {
  // Hierarchical/Static Accessors
  static nodes_by_id: Record<string, SkillNode> = {};
  static prenode_by_id: Record<string, SkillNode> = {};
  static postnodes_by_id: Record<string, SkillNode[]> = {};
  static parentTree_by_id: Record<string, NodeTree> = {};

  // SkillNode Properies
  node_type: node_type;

  id: string;
  title: string;
  description: string;
  filepath: string;

  constructor(meta_data: SkillNodeMetaData) {
    this.node_type = meta_data.node_type;
    this.id = meta_data.id;
    this.title = meta_data.title;
    this.description = meta_data.description;
    this.filepath = meta_data.filepath;
  }

  /* Prenode Accessors */

  /* Returns true if the active SkillNode has a prenode , returns false otherwise */
  get hasPrenode(): boolean {
    return Object.hasOwn(SkillNode.prenode_by_id, this.id);
  }

  /* Returns true if the active Skillnode has no prenodes, returns true otherwise. */
  get isRoot(): boolean {
    return !this.hasPrenode;
  }

  /* Returns the prenode of the active SkillNode if it has one; throws error otherwise */
  get prenode(): SkillNode {
    if (this.hasPrenode) {
      return SkillNode.prenode_by_id[this.id];
    } else {
      throw new Error("Attempted to access prenode of node that does not have a prenode.");
    }
  }

  /* Postnode Accessors */

  /* Returns true if the active SkillNode has any post nodes, returns false otherwise*/
  get hasPostnodes(): boolean {
    return Object.hasOwn(SkillNode.postnodes_by_id, this.id);
  }

  /* Returns true if the active SkillNode has any post nodes, returns false otherwise*/
  get isLeaf(): boolean {
    return !this.hasPostnodes;
  }

  /* Returns an array of the active nodes postnodes; returns an empty array if no postnodes exist */
  get postNodes(): SkillNode[] {
    if (this.hasPostnodes) {
      return SkillNode.postnodes_by_id[this.id];
    } else {
      return [];
    }
  }

  /* NodeTree Accessors */
  get parentTree(): NodeTree {
    return SkillNode.parentTree_by_id[this.id];
  }

  /* World Root Node States*/

  get isInWorldRootTree(): boolean {
    return this.parentTree.tree_type == "world_tree";
  }

  get isWorldRootNode(): boolean {
    return this.isRoot && this.isInWorldRootTree && this == this.parentTree.root;
  }

  getPathToWorldRoot(): SkillNode[] {
    const pathFromWorldRoot: SkillNode[] = [];

    let current_tracking_node: SkillNode = this;

    while (!current_tracking_node.isWorldRootNode) {
      pathFromWorldRoot.push(current_tracking_node);
      if (this.hasPrenode) {
        current_tracking_node = current_tracking_node.prenode;
      } else if (current_tracking_node.parentTree instanceof CategoryTree) {
        current_tracking_node = current_tracking_node.parentTree.category_parent;
      }
    }
    // Accounts for off-by-one since world root wont be account for by while loop.
    pathFromWorldRoot.push(current_tracking_node);

    return pathFromWorldRoot;
  }
}

export class CategoricalNode extends SkillNode {
  trees: NodeTree[] = [];
  constructor(meta_data: CategoricalNodeMetaData) {
    super(meta_data);
    meta_data.roots.forEach((rootId) => {
      this.trees.push(new CategoryTree(SkillNode.nodes_by_id[rootId], this));
    });
  }
}

// Base Class exclusively used for world tree initialization.
export class NodeTree {
  root: SkillNode;
  tree_type: treeType;
  tree_children: SkillNode[] = [];

  // Defined by Categorical Node
  constructor(root: SkillNode) {
    this.root = root;
    this.tree_type = "world_tree";

    // Index Parent Trees by all skill nodes in root descendents
    this.#initialize_node_as_tree_descendant(root);
  }

  #initialize_node_as_tree_descendant(node: SkillNode): void {
    SkillNode.parentTree_by_id[node.id] = this;
    this.tree_children.push(node);
    if (node.hasPostnodes) {
      node.postNodes.forEach((post_node) => {
        this.#initialize_node_as_tree_descendant(post_node);
      });
    }
  }
}

export class CategoryTree extends NodeTree {
  category_parent: CategoricalNode;

  constructor(root: SkillNode, category_parent: CategoricalNode) {
    super(root);
    this.category_parent = category_parent;
    this.tree_type = "categorical_tree";
  }
}
