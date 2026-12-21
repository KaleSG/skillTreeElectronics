import type  {NodeId} from "@ts/SkillTreeEngine/SkillTreeEngine"
interface SkillMetaData {
  id: NodeId;
  source: string;
  requisite_ids: Set<Set<NodeId>>;
  unlock_ids: Set<NodeId>;
  root: boolean;
}
