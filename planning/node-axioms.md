# Node Axiomal Restrictions

## Definitions
**Node** - A single unit representing a skill/subject/article within the skill tree. Each node within the skill tree must meet the following requirements:
* A node must have one or more associated nodes that fall under one of two categories:
    * Immediate Ancestor(s) (Prerequisite Node)
    * Immediete Descendant(s) (Unlock Nodes)
* Only **one** node can be a *world node*.

**Prerequisite Node** (Immediate Ancestor) - Given some node, its *prerequisite node*, or immediate ancesor, is a node that should be completed prior to attempting to learn content associated with the current node.

**Unlock Node** (Immediate Descendant) - Given some node, its *unlock node*, or immediate descendant, is a node that may be completed after having fully completed the learning objectives associated with the current node.

**World Node** (Final Ancestor) - A node that cannot have any ancestors, but may have descendants. There may only be a single world node in the skill tree.
