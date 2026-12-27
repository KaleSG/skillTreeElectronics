import { DrawingCanvas } from "./DrawingCanvas";
import { Matrice2D, Vector2D } from "./Vector";
import { TreeEdge, TreeNode } from "./TreeNode";
import { SkillTreeNodeIndex, type NodeId, type NodeIndex, type SkillTreeNode } from "../SkillTreeEngine";

// for node event handling
export const node_id_attribute_name = "node_id";
export const requisite_node_class = "requisite_node";

/** Takes an ordered array of Hexagon objects to form the ring of the skilltree.
 * This doesn't handle any nodal connection logic, it just takes layers and creates rings of TreeNode objects
 */
export class TreeRings {
  layers: Record<number, TreeNode[]> = {};
  skilltreenode_index: NodeIndex;
  treenode_index: Record<NodeId, TreeNode>;
  canvas: DrawingCanvas;
  world_center: Vector2D = new Vector2D([0, 0]);
  direction: Vector2D = new Vector2D([1, 0]);
  target_locked: boolean = false;
  #targetNode: TreeNode | undefined;

  constructor(canvas: DrawingCanvas, skilltreenode_index: NodeIndex = {}) {

    // mobile change direction to upwards or if height is taller than width
    if (window.innerHeight > window.innerWidth) {
      this.direction = new Vector2D([0,1]);
    }

    this.canvas = canvas;
    const container = canvas.containerDom;
    this.skilltreenode_index = skilltreenode_index;

    this.treenode_index = {};
    Object.values(skilltreenode_index).forEach((node) => {
      let radius = 100;
      if (node.id == "root") {
        radius = 150;
      }
      const addedTreeNode = new TreeNode(node, node_id_attribute_name, radius);
      this.treenode_index[node.id] = addedTreeNode;
    });

    //initialize_edges
    Object.values(this.treenode_index).forEach(node=> {
      node.skillTreeNode.requisite_ids.forEach(requisite_set=>requisite_set.forEach(req_node_id=> {
        const requisite_node: TreeNode | undefined = this.treenode_index[req_node_id];
        if (requisite_node !== undefined) {
          const edge = new TreeEdge(requisite_node, node);
          node.requisite_edges[req_node_id] = edge;
          requisite_node.unlock_edges[node.skillTreeNode.id] = edge;
          canvas.addObject(edge.canvasLine);
        }
      }))
    })

    Object.values(this.treenode_index).forEach(node=>{

      this.#addNode(node, node.skillTreeNode.layer);
    })

    // event handling
    container.addEventListener("pointerout", (mouseEvent) => {
      if (!this.target_locked) {
        const target_element = mouseEvent.target;
        if (target_element instanceof SVGPolygonElement) {
          if (node_id_attribute_name in target_element.dataset) {
            // basically anything with this is guaranteed to be a node
            this.clearTargetNode();
            this.update();
          }
        }
      }
    });

    container.addEventListener("pointerover", (mouseEvent) => {
      if (!this.target_locked) {
        const target_element = mouseEvent.target;
        if (target_element instanceof SVGPolygonElement) {
          if (node_id_attribute_name in target_element.dataset) {
            // basically anything with this is guaranteed to be a node
            const id = target_element.getAttribute(`data-${node_id_attribute_name}`);

            if (id !== null) {
              const targetNode = this.treenode_index[id];
              if (targetNode !== undefined) {
                //nodes that exist within the collection
                this.setTargetNode(targetNode);
              }
            }
          }
        }
      }
    });

    document.addEventListener("pointerdown", (mouseEvent) => {

      const target_element = mouseEvent.target;
      if (target_element instanceof SVGPolygonElement) {
        if (node_id_attribute_name in target_element.dataset) {
          // basically anything with this is guaranteed to be a node
          const id = target_element.getAttribute(`data-${node_id_attribute_name}`);

          if (id !== null) {
            const targetNode = this.treenode_index[id];
            if (targetNode !== undefined) {
              //nodes that exist within the collection

              this.setTargetNode(targetNode);
              this.target_locked = true;


            }
          }
        }
      } else {
        this.clearTargetNode();
        this.target_locked = false;
      }

    });

    this.update();
  }

  get hasTarget() {
    return !(this.#targetNode == undefined);
  }
  #addNode(node: TreeNode, layer: number) {
    // check root validity
    if (this.layers[layer] !== undefined) {
      this.layers[layer].push(node);
    } else {
      this.layers[layer] = [node];
    }

    this.canvas.addObject(node.canvasObject);
    return node;
  }

  setTargetNode(node: TreeNode) {
    this.#targetNode = node;
    this.update();
  }

  clearTargetNode(): void {
    this.#targetNode = undefined;
    this.update();
  }

  update() {
    // TO-DO: Handle Node Targetting

    if (this.hasTarget && this.#targetNode !== undefined) {
      const target_requisite_ids: Set<NodeId> = new Set<NodeId>();
      const target_node: TreeNode = this.#targetNode;

      const remaining_requisites: SkillTreeNode[] = [target_node.skillTreeNode];

      target_requisite_ids.add(target_node.skillTreeNode.id);

      while (remaining_requisites.length !== 0) {
        const currentNode: SkillTreeNode | undefined = remaining_requisites.pop();
        if (currentNode !== undefined) {
          currentNode.requisite_ids.values().forEach((requisite_options) => {
            requisite_options.forEach((id) => {
              const requisite_skilltreenode: SkillTreeNode = this.skilltreenode_index[id];
              target_requisite_ids.add(id);
              remaining_requisites.push(requisite_skilltreenode);
            });
          });
        }
      }

      Object.values(this.layers).forEach((layer_nodes) => {
        layer_nodes.forEach((node) => {
          const isRequisite = target_requisite_ids.has(node.skillTreeNode.id);
          node.disabled = !isRequisite;
          if (isRequisite) {
            node.requisite = true;
            node.canvasObject.domElement.classList.remove("disabled");
            node.canvasObject.domElement.classList.add("requisite");
          } else {
            node.canvasObject.domElement.classList.add("disabled");
            node.canvasObject.domElement.classList.remove("requisite");
            node.update()
          }
        });
      });
    } else {
      Object.values(this.treenode_index).forEach((treeNode) => {
        treeNode.disabled = false;
        treeNode.requisite = false;
        treeNode.canvasObject.domElement.classList.remove("disabled");
        treeNode.canvasObject.domElement.classList.remove("requisite");
      });
    }

    const visibleNodesByLayer: Record<number, TreeNode[]> = {};
    Object.entries(this.layers).forEach(([layer, layer_nodes]) => {
      visibleNodesByLayer[Number(layer)] = layer_nodes.filter((node) => {
        return !node.disabled;
      });
    });

    let layer_radius = 0;

    Object.entries(visibleNodesByLayer).forEach(([layer, layer_nodes]) => {
      if (Number(layer) == 0) {
        if (layer_nodes.length !== 0) {
          layer_radius += layer_nodes[0].radius / 2;
        }
        return;
      }
      if (layer_nodes.length != 0) {
        const layer_node_radius = layer_nodes[0].radius;

        const distance_from_centers = 2.5 * layer_node_radius;
        const layer_radius_addition = 2.5 * layer_node_radius;

        layer_radius += layer_radius_addition;

        // angle between each node
        const angle_between_nodes = 2 * Math.asin(distance_from_centers / 2 / layer_radius);
        const rotateNodeMatrice = Matrice2D.createRotationMatrice(angle_between_nodes);

        // total angle taken up by node centers
        const total_angle = angle_between_nodes * (layer_nodes.length - 1);

        // shift angle for orienting nodes rightward
        const angle_translate = -total_angle / 2;
        const angleTranslateMatrice = Matrice2D.createRotationMatrice(angle_translate);

        let last_vertice_position: Vector2D;
        if (this.#targetNode !== undefined) {
          const target_direction: Vector2D = Vector2D.subtract(this.#targetNode?.position, this.world_center);

          last_vertice_position = Vector2D.scale(target_direction.unit, layer_radius);
        } else {
          last_vertice_position = Vector2D.scale(this.direction.unit, layer_radius);
        }

        layer_nodes.forEach((node) => {
          const translated = angleTranslateMatrice.applyToVector(last_vertice_position);

          node.position = translated;
          const rotated = rotateNodeMatrice.applyToVector(last_vertice_position);

          last_vertice_position = rotated;
        });
      }
    });
  }
}
