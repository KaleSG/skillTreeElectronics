import { DrawingCanvas } from "./DrawingCanvas";
import { Matrice2D, Vector2D } from "./Vector";
import { TreeNode } from "./TreeNode";

export const hidden_node_class = "hidden"; // used to interface hidden nodes

/** Takes an ordered array of Hexagon objects to form the ring of the skilltree.
 * This doesn't handle any nodal connection logic, it just takes layers and creates rings of TreeNode objects
 */
export class TreeRings {
  layers: Record<number, TreeNode[]> = {};
  canvas: DrawingCanvas;
  world_center: Vector2D = new Vector2D([0, 0]);
  direction: Vector2D = new Vector2D([1,0]);


  constructor(canvas: DrawingCanvas) {
    this.canvas = canvas;
  }

  addNode(node: TreeNode, layer: number) {
    // check root validity
    if (this.layers[layer] !== undefined) {
      this.layers[layer].push(node);
    } else {
      this.layers[layer] = [node];
    }
    this.canvas.addObject(node.canvasObject);
    this.update();
    return node;
    
  }

  update() {
    const visibleNodesByLayer: Record<number, TreeNode[]> = {};
    Object.entries(this.layers).forEach(([layer, layer_nodes]) => {
      visibleNodesByLayer[Number(layer)] = layer_nodes.filter((node) => {4
        return (!node.disabled);
      });
    });

    let layer_radius = 0;

    Object.entries(visibleNodesByLayer).forEach(([layer,layer_nodes]) => {
      if (Number(layer) == 0) {
        if (layer_nodes.length !== 0) {
          layer_radius += layer_nodes[0].radius/2;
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

        let last_vertice_position = Vector2D.scale(this.direction.unit,layer_radius)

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
