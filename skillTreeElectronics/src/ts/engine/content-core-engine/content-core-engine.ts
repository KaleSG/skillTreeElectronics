/** content-core-engine.ts
 * 
 * filepath: src/ts/engine/content-core-engine/content-core-engine.ts
 * author: Kale Suarez
 * 
 * description:
 *  This file is the authoritative engine for loading skill tree content into the website through Astro's
 *  backend. It handles the following tasks, in order:
 *      - Extract & Validate file format from src\learning-content\src\**\*.mdx for skill nodes and categorical nodes
 *      - Validate content of skill node mdx frontmatter
 *      - Validate Familial Hierarchy & Architecture of all nodes
 *      - Generate the Content Tree and expose validated nodes/categories/world roots to external modules
 */

/* Path Configuration */
const source_content_path = "/src/learning-content/src";
const test_content_path = "/src/learning-content/src";

/* File Extension Configuration */
const categorical_node_file_extension = ".categorical.mdx";
const skill_node_file_extension = ".skill.mdx";




/* Testing */

// Extract 