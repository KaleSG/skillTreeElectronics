// The visual representation of skill nodes on the skill tree. This also wraps the shared SkillTreeNode interface in SkillTreeEngine.ts
import type { SkillTreeNode, NodeIndex, NodeId } from "../SkillTreeEngine";
import * as CanvasObject from "./CanvasObject";
import { Vector2D } from "./Vector";
import {} from "./TreeRings";
import type { number } from "astro:schema";
const svgNS = "http://www.w3.org/2000/svg";

// Class / Attribute Constants
const node_group_class = "tree-node-group";

const max_text_font: number = 50;

export class TreeNode {
  #skill_tree_node: SkillTreeNode;
  #node_base: CanvasObject.Hexagon;
  #node_title: CanvasObject.Text;
  #tree_node_group: CanvasObject.Group;
  

  #disabled: boolean = false;

  constructor(skillTreeNode: SkillTreeNode, node_id_attribute_name: string, radius: number = 50) {
    this.#skill_tree_node = skillTreeNode;

    const visual_node: CanvasObject.Hexagon = new CanvasObject.Hexagon(new Vector2D([0, 0]), radius);

    // calculate font size to fit within hexagon
    const n_char = skillTreeNode.title.length;
    const font_size = Math.min((3 * radius) / n_char,max_text_font);

    const node_title_element: CanvasObject.Text = new CanvasObject.Text(
      skillTreeNode.title,
      font_size,
      new Vector2D([0, 0]),
    );

    const group: CanvasObject.Group = new CanvasObject.Group([visual_node, node_title_element]);

    group.domElement.classList.add(node_group_class);

    visual_node.domElement.dataset[node_id_attribute_name] = skillTreeNode.id;
   

    this.#tree_node_group = group;
    this.#node_base = visual_node;
    this.#node_title = node_title_element;
  }

  get position(): Vector2D {
    return this.#tree_node_group.position.clone();
  }

  set position(pos: Vector2D) {
    this.#tree_node_group.position = pos.clone();
  }

  get title() {
    return this.#skill_tree_node.title;
  }

  get canvasObject() {
    return this.#tree_node_group;
  }

  get skillTreeNode(): SkillTreeNode {
    return this.#skill_tree_node;
  }

  get radius() {
    return this.#node_base._radius;
  }

  set radius(radius: number) {
    this.#node_base._radius = radius;
    this.update();
  }

  get disabled() {
    return this.#disabled;
  }

  set disabled(is_hidden: boolean) {
    if (this.#disabled !== is_hidden) {
      this.#disabled = is_hidden;
      this.update();
    }
    
  }

  update() {
    //disable update
   
    const n_char = this.#skill_tree_node.title.length;
    const font_size = Math.min((3 * this.#node_base._radius) / n_char,max_text_font);
    this.#node_title.fontSize = font_size;
    this.#node_base.radius = this.#node_base._radius;
  }
}
