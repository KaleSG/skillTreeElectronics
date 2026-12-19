import type { NodeId } from "../SkillTreeEngine";
import {
  buildValidatedSkillNodeIndexFromCollection,
  type SkillNode,
  type SkillNodeCollection,
} from "./SkillNode"; // <- your validator file

// ---------- helpers ----------
const req = (...groups: NodeId[][]): Set<Set<NodeId>> => new Set(groups.map((g) => new Set(g)));

const node = (id: NodeId, requisites: NodeId[][], root = false): SkillNode => ({
  id,
  source: `skills/${id}.md`,
  requisite_ids: req(...requisites),
  unlock_ids: new Set<NodeId>(), // filled by buildSkillNodeUnlocks
  root,
});

// ---------- the valid base tree (single root, AND groups, OR groups, diamonds) ----------
const base = (): SkillNodeCollection => [
  node("root", [], true),

  node("vectors", [["root"]]),
  node("matrices", [["vectors"]]),
  node("dot-product", [["vectors"]]),
  node("linear-independence", [["vectors"]]),
  node("orthogonality", [["dot-product"]]),
  node("linear-systems", [["matrices"]]),
  node("gaussian-elimination", [["linear-systems"]]),

  node("matrix-multiplication", [["matrices"], ["dot-product"]]),
  node("gram-schmidt", [["orthogonality"], ["linear-independence"]]),

  node("matrix-inverse", [["linear-systems"], ["gaussian-elimination", "matrix-multiplication"]]),
  node("qr-factorization", [["matrix-multiplication"], ["gram-schmidt", "gaussian-elimination"]]),
  node("least-squares", [["orthogonality"], ["matrix-inverse", "qr-factorization"]]),
];

// Diamond ladder: 2 nodes per layer, each requires both nodes of the previous layer.
// The path-based traversal does 2^layers pops on this, so it is a time stress test.
const ladder = (layers: number): SkillNodeCollection => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const out: SkillNodeCollection = [node("root", [], true)];
  for (let i = 1; i <= layers; i++) {
    const prev = i === 1 ? ["root"] : [`a-${pad(i - 1)}`, `b-${pad(i - 1)}`];
    out.push(node(`a-${pad(i)}`, [prev]), node(`b-${pad(i)}`, [prev]));
  }
  return out;
};

// ---------- cases ----------
export interface TestCase {
  name: string;
  build: () => SkillNodeCollection;
  /** undefined = must pass; otherwise a substring of the thrown error message */
  expectError?: string;
}

export const cases: TestCase[] = [
  // ===== should pass =====
  { name: "valid base tree", build: base },
  { name: "valid ladder (12 layers)", build: () => ladder(12) },
  { name: "valid root-only tree", build: () => [node("root", [], true)] },

  // ===== Phase 1: single-node / collection checks =====
  {
    name: "no root",
    build: () => [node("vectors", [["root"]])],
    expectError: "Must be exactly 1 root",
  },
  {
    name: "two roots",
    build: () => [...base(), node("second-root", [], true)],
    expectError: "Must be exactly 1 root",
  },
  {
    name: "root has wrong id",
    build: () => [node("start", [], true), node("vectors", [["start"]])],
    expectError: "Root Node must have id 'root'",
  },
  {
    name: "root has requisites",
    build: () => [node("root", [["vectors"]], true), node("vectors", [["root"]])],
    expectError: "Root SkillNode attempted to initialize with a requisited-id",
  },
  {
    name: "non-root with no requisites",
    build: () => [...base(), node("floating", [])],
    expectError: "Non-Root SkillNode attempted to initialize with no requisite-ids",
  },
  {
    name: "empty requisite group",
    build: () => [...base(), { ...node("empty-group", []), requisite_ids: new Set([new Set<NodeId>()]) }],
    expectError: "empty requisite subset",
  },
  {
    name: "id too short",
    build: () => [...base(), node("ab", [["root"]])],
    expectError: "atleast 3 chars",
  },
  {
    name: "id has uppercase",
    build: () => [...base(), node("Bad-Id", [["root"]])],
    expectError: "does not meet all requirements",
  },
  {
    name: "id ends with dash",
    build: () => [...base(), node("bad-", [["root"]])],
    expectError: "does not meet all requirements",
  },
  {
    name: "id has space",
    build: () => [...base(), node("bad id", [["root"]])],
    expectError: "does not meet all requirements",
  },
  {
    name: "duplicate id",
    build: () => [...base(), node("vectors", [["root"]])],
    expectError: "Redundant Ids",
  },

  // ===== Phase 2: existence =====
  {
    name: "requires a node that does not exist",
    build: () => [...base(), node("ghost-user", [["ghost"]])],
    expectError: "nodes require non-existant nodes",
  },
  {
    name: "OR group contains a missing node",
    build: () => [...base(), node("half-ghost", [["vectors", "ghost"]])],
    expectError: "nodes require non-existant nodes",
  },

  // ===== Phase 3: reachability and cycles =====
  {
    name: "unreachable island (two nodes require each other)",
    build: () => [...base(), node("island-a", [["island-b"]]), node("island-b", [["island-a"]])],
    expectError: "Path does not exist",
  },
  {
    name: "tail hanging off an island",
    build: () => [
      ...base(),
      node("island-a", [["island-b"]]),
      node("island-b", [["island-a"]]),
      node("island-tail", [["island-a"], ["vectors"]]),
    ],
    expectError: "Path does not exist",
  },
  {
    name: "reachable deadlock (loop-a needs root AND loop-b)",
    build: () => [...base(), node("loop-a", [["root"], ["loop-b"]]), node("loop-b", [["loop-a"]])],
    expectError: "Loops in passed index",
  },
  {
    name: "OR-escape cycle (loop-a needs root OR loop-b) -- still a cycle, must be rejected",
    build: () => [...base(), node("loop-a", [["root", "loop-b"]]), node("loop-b", [["loop-a"]])],
    expectError: "Loops in passed index",
  },
  {
    name: "self-reference",
    build: () => [...base(), node("self-skill", [["root", "self-skill"]])],
    expectError: "Loops in passed index",
  },
  {
    name: "long cycle (a -> b -> c -> d -> a) hanging off vectors",
    build: () => [
      ...base(),
      node("cycle-a", [["vectors", "cycle-d"]]),
      node("cycle-b", [["cycle-a"]]),
      node("cycle-c", [["cycle-b"]]),
      node("cycle-d", [["cycle-c"]]),
    ],
    expectError: "Loops in passed index",
  },
];

// Optional stress case, kept out of `cases` because it is slow with the per-path traversal.
// 2^20 is about 1M pops; raise or lower it to see where it hurts.
export const stressCase: TestCase = { name: "STRESS ladder (20 layers)", build: () => ladder(20) };

// ---------- runner ----------
export function runAll(extra: TestCase[] = []) {
  const realWarn = console.warn;
  const realLog = console.log;
  let failed = 0;

  for (const c of [...cases, ...extra]) {
    console.warn = () => {}; // silence validator chatter during tests
    console.log = () => {};

    let message: string | undefined;
    try {
      buildValidatedSkillNodeIndexFromCollection(c.build());
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }

    console.warn = realWarn;
    console.log = realLog;

    const ok = c.expectError === undefined ? message === undefined : message?.includes(c.expectError) === true;

    if (!ok) failed++;
    console.log(
      `${ok ? "PASS" : "FAIL"}  ${c.name}` +
        (ok ? "" : `\n      expected: ${c.expectError ?? "no error"}\n      got:      ${message ?? "no error"}`),
    );
  }

  console.log(failed === 0 ? "\nAll cases behaved as expected." : `\n${failed} case(s) failed.`);
  return failed;
}

runAll(); // or runAll([stressCase])