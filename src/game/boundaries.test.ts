// Boundary and scan test (task 1.3).
//
// Scans the non-test source files under src/game/** and the game scripts under scripts/ and fails
// on the module-boundary, determinism, information-isolation and network rules of design.md
// (Architecture, "Rules enforced by the boundary test").
//
// The scanner is a pure function (`scanSource`) so that it can be unit-tested with fixture strings.
// Comments, string literals, template text and regex literals are blanked before matching, except
// that import specifiers are extracted first from the string tokens, so documentation does not
// trigger the scan but import paths stay visible to the import rules.

import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------------------------
// Scanner
// ---------------------------------------------------------------------------------------------

export type RuleId =
  | "optical-import"
  | "node-import"
  | "dom-global"
  | "nondeterminism"
  | "ai-internal-import"
  | "ai-allow-list"
  | "ui-internal-import"
  | "ui-allow-list"
  | "network-api"
  | "score-table";

export interface Violation {
  readonly rule: RuleId;
  readonly file: string;
  readonly line: number;
  readonly match: string;
}

/** The only file that may import `src/optical` (a test file, so the scan never reads it anyway). */
const OPTICAL_ALLOW_LIST: readonly string[] = ["src/game/core/fragment-layout.parity.test.ts"];
/** The only file that may use network APIs. */
const NETWORK_ALLOWED_FILE = "src/game/ui/public/sw.js";
/** The only file that may hold a numeric score table. */
const SCORE_TABLE_OWNER = "src/game/core/score.ts";
/** Game scripts named in design.md (Folder Layout). Other scripts under scripts/ belong to src/optical. */
const GAME_SCRIPTS: readonly string[] = ["scripts/build-sw.ts", "scripts/simulate.ts"];

/**
 * The core modules a production file under src/game/ai/ may import (design.md, "Rules enforced by the boundary
 * test", row `ai/`; the same list is in src/game/README.md). Type-only and value imports alike. Names are core
 * module file names without extension. `core/composite-code` is NOT listed: it appears in the design's dependency
 * diagram and in the README module graph, but not in the table that defines the rule.
 */
export const AI_ALLOWED_CORE_MODULES: readonly string[] = [
  "types",
  "cards",
  "geometry",
  "fragment-layout",
  "board",
  "score",
  "prng",
  "view",
];

/** The single trusted ui/ module that owns the sealed GameState (design: "core/engine through controller"). */
export const UI_CONTROLLER_FILE = "src/game/ui/controller.ts";

/**
 * The core modules a ui/ file other than the controller ("screen" modules, helpers, main) may import: the design
 * table row `ui/` lists `core/view` and `core/types` (the engine only "through controller"). A screen must not even
 * name `GameState`, so `core/state` is not here.
 */
export const UI_SCREEN_ALLOWED_CORE_MODULES: readonly string[] = ["types", "view"];

/**
 * The core modules the controller may import. `types`, `view`, `state` (GameState, newGame, defaultConfig) and
 * `engine` (reduce, actingSeats) come from the design table and the task text; `replay` is in the design diagram
 * (CTRL --> REP). `prng` is NOT in the design table: ui/ may not import sim/ (so `decisionSeed` of sim/play-game.ts
 * is unreachable) and the controller re-derives the same decision seed with `mix32`; controller.test.ts proves the
 * equivalence against `playGame`. `fragment-layout` is allowed for the controller ONLY (task 17.4, design
 * "Rotation capability metadata"): it calls `rotationChangesCorners(card)` for the viewer's own Hand and hands
 * screens booleans. `seed` is allowed for the controller ONLY (task 19.1): `startFromSetup` calls `parseSeed` on the
 * seed text of the setup screen, so that screens never parse a seed. `deck` and `rules` stay forbidden.
 */
export const UI_CONTROLLER_ALLOWED_CORE_MODULES: readonly string[] = [
  "types",
  "view",
  "state",
  "engine",
  "replay",
  "prng",
  "fragment-layout",
  "seed",
];

/**
 * The pure Guess input model has a narrow core import (task 18.1, design "Task 18 interaction contracts"): the
 * Guess input model calls `validateGuess` and reads `GUESS_MIN` and `GUESS_MAX` from `core/score` so that the 4..52
 * rule stays in one place. Same pattern as `controller.ts` importing `core/fragment-layout`; no other ui/ file may.
 */
export const UI_GUESS_MODEL_FILE = "src/game/ui/guess-model.ts";
export const UI_GUESS_MODEL_ALLOWED_CORE_MODULES: readonly string[] = [...UI_SCREEN_ALLOWED_CORE_MODULES, "score"];

/** Setup reads the default score table and validates edits without reaching into the engine. */
const UI_SETUP_MODEL_FILE = "src/game/ui/setup-model.ts";
const UI_SETUP_MODEL_ALLOWED_CORE_MODULES = [...UI_SCREEN_ALLOWED_CORE_MODULES, "score", "geometry"];

/** The ai/ modules the controller may import: the registry (design table) and the `AIStrategy` types. */
export const UI_CONTROLLER_ALLOWED_AI_MODULES: readonly string[] = ["registry", "strategy"];

const NODE_IMPORT_AREAS = new Set(["core", "ai", "persistence", "ui"]);
const PURE_AREAS = new Set(["core", "ai"]);

interface Stripped {
  /** Same length as the source; comments, string contents, template text and regex literals blanked. */
  readonly code: string;
  readonly strings: readonly { readonly start: number; readonly value: string }[];
}

const KEYWORDS_BEFORE_REGEX = new Set([
  "return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do", "instanceof", "yield", "await",
]);

const isIdentChar = (c: string): boolean => /[\w$]/.test(c);
const blank = (c: string): string => (c === "\n" || c === "\r" ? c : " ");

export function strip(source: string): Stripped {
  const n = source.length;
  const code: string[] = [];
  const strings: { start: number; value: string }[] = [];
  const templateStack: number[] = [];
  let braceDepth = 0;
  let lastSig = "";
  let i = 0;

  const emitCode = (c: string): void => {
    code.push(c);
    if (!/\s/.test(c)) lastSig = c;
  };

  // Consumes template text from `start` up to a closing backtick or a `${`. Returns the next index.
  const scanTemplateText = (start: number): number => {
    let j = start;
    while (j < n) {
      const c = source[j] as string;
      if (c === "\\") {
        code.push(" ");
        if (j + 1 < n) code.push(blank(source[j + 1] as string));
        j += 2;
      } else if (c === "`") {
        code.push("`");
        lastSig = "`";
        return j + 1;
      } else if (c === "$" && source[j + 1] === "{") {
        code.push(" ", " ");
        templateStack.push(braceDepth);
        lastSig = "{";
        return j + 2;
      } else {
        code.push(blank(c));
        j++;
      }
    }
    return j;
  };

  const lastWord = (): string => {
    let end = code.length;
    while (end > 0 && /\s/.test(code[end - 1] as string)) end--;
    let begin = end;
    while (begin > 0 && isIdentChar(code[begin - 1] as string)) begin--;
    return code.slice(begin, end).join("");
  };

  const regexAllowed = (): boolean => {
    if (lastSig === "") return true;
    if (isIdentChar(lastSig)) return KEYWORDS_BEFORE_REGEX.has(lastWord());
    return "(,=:[!&|?{};+-*%<>~^".includes(lastSig);
  };

  while (i < n) {
    const c = source[i] as string;
    const next = source[i + 1];

    if (c === "/" && next === "/") {
      while (i < n && source[i] !== "\n") {
        code.push(" ");
        i++;
      }
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      for (; i < stop; i++) code.push(blank(source[i] as string));
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      let value = "";
      while (j < n && source[j] !== c && source[j] !== "\n") {
        if (source[j] === "\\" && j + 1 < n) {
          value += source[j + 1];
          j += 2;
        } else {
          value += source[j];
          j++;
        }
      }
      strings.push({ start: i, value });
      emitCode(c);
      for (let k = i + 1; k < j; k++) code.push(" ");
      if (j < n && source[j] === c) {
        emitCode(c);
        j++;
      }
      lastSig = c;
      i = j;
    } else if (c === "`") {
      emitCode("`");
      i = scanTemplateText(i + 1);
    } else if (c === "{") {
      braceDepth++;
      emitCode(c);
      i++;
    } else if (c === "}") {
      if (templateStack.length > 0 && templateStack[templateStack.length - 1] === braceDepth) {
        templateStack.pop();
        code.push(" ");
        i = scanTemplateText(i + 1);
      } else {
        braceDepth--;
        emitCode(c);
        i++;
      }
    } else if (c === "/" && regexAllowed()) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < n && source[j] !== "\n") {
        const d = source[j] as string;
        if (d === "\\") j += 2;
        else if (d === "[") { inClass = true; j++; }
        else if (d === "]") { inClass = false; j++; }
        else if (d === "/" && !inClass) { closed = true; j++; break; }
        else j++;
      }
      if (closed) {
        for (let k = i; k < j; k++) code.push(" ");
        lastSig = "v"; // a value: a following "/" is a division
        i = j;
      } else {
        emitCode(c);
        i++;
      }
    } else {
      emitCode(c);
      i++;
    }
  }
  return { code: code.join(""), strings };
}

const IMPORT_PREFIX = /(?:\bfrom|\bimport\s*\(|\bimport|\brequire\s*\()\s*$/;

/** Import specifiers: string tokens that follow `from`, `import`, `import(` or `require(`. */
function importSpecifiers(stripped: Stripped): { value: string; index: number }[] {
  const out: { value: string; index: number }[] = [];
  for (const s of stripped.strings) {
    const before = stripped.code.slice(Math.max(0, s.start - 40), s.start);
    if (IMPORT_PREFIX.test(before)) out.push({ value: s.value, index: s.start });
  }
  return out;
}

const normalizePath = (path: string): string => path.replace(/\\/g, "/").replace(/^\.\//, "");

function areaOf(path: string): string | undefined {
  const m = /^src\/game\/([^/]+)\//.exec(path);
  return m ? m[1] : undefined;
}

/** Name of the global itself, or the same name reached through globalThis, window or self. */
function globalRef(nameSource: string): RegExp {
  return new RegExp(`(?<![\\w$.])${nameSource}\\b|\\b(?:globalThis|window|self)\\s*\\.\\s*${nameSource}\\b`, "g");
}

const DOM_GLOBALS = globalRef("(?:window|document|localStorage|navigator)");
const NONDETERMINISM: readonly RegExp[] = [
  /\bMath\s*\.\s*random\b/g,
  globalRef("Date"),
  globalRef("performance\\s*\\.\\s*now"),
  globalRef("crypto"),
];
const NETWORK: readonly RegExp[] = [
  globalRef("fetch"),
  globalRef("XMLHttpRequest"),
  globalRef("WebSocket"),
  /\bsendBeacon\b/g,
];
const SCORE_TABLE = /\brewardByError\s*[:=]\s*\[/g;
const SCORE_TABLE_QUOTED_KEY = /["']rewardByError["']\s*:\s*\[/g;
const AI_INTERNAL_IMPORT = /(?:^|\/)core\/(?:state|engine|deck|replay|rules)(?:\.[cm]?[jt]sx?)?$/;
const UI_SCREEN_INTERNAL_IMPORT = AI_INTERNAL_IMPORT;
const UI_CONTROLLER_INTERNAL_IMPORT = /(?:^|\/)core\/(?:deck|rules)(?:\.[cm]?[jt]sx?)?$/;
const MODULE_EXTENSION = /\.[cm]?[jt]sx?$/;
/** `import(` or `require(` whose argument does not start with a string literal (the target cannot be checked). */
const NON_LITERAL_IMPORT = /(?<![\w$.])(?:import|require)\s*\(\s*(?!["'\s)])/g;

/**
 * Why `specifier`, imported by the ai/ file `file`, is outside the allow-list, or `undefined` when it is allowed.
 * Relative specifiers are resolved against the importing file, so `../core/turn`, `../core/turn.ts` and
 * `./../core/turn` all name `src/game/core/turn`. `node:` specifiers are left to the `node-import` rule.
 */
function aiAllowListProblem(file: string, specifier: string): string | undefined {
  if (specifier.startsWith("node:")) return undefined;
  if (!specifier.startsWith("./") && !specifier.startsWith("../") && specifier !== "." && specifier !== "..") {
    return "bare or absolute module";
  }
  const resolved = posix.normalize(posix.join(posix.dirname(file), specifier)).replace(MODULE_EXTENSION, "");
  if (resolved === "src/game/ai" || resolved.startsWith("src/game/ai/")) return undefined;
  const core = /^src\/game\/core\/([^/]+)$/.exec(resolved);
  if (core !== null && AI_ALLOWED_CORE_MODULES.includes(core[1] as string)) return undefined;
  return `not an allowed module (${resolved})`;
}

/**
 * Why `specifier`, imported by the ui/ file `file`, is outside the allow-list, or `undefined` when it is allowed.
 * ui/ files may import ui/, i18n/ and persistence/ (design table), plus core and ai modules by file kind: the
 * controller (`UI_CONTROLLER_FILE`) has `UI_CONTROLLER_ALLOWED_CORE_MODULES` and `UI_CONTROLLER_ALLOWED_AI_MODULES`;
 * every other ui/ file has `UI_SCREEN_ALLOWED_CORE_MODULES` and no ai/ module. Relative specifiers are resolved
 * against the importing file; `node:` specifiers are left to the `node-import` rule.
 */
function uiAllowListProblem(file: string, specifier: string): string | undefined {
  if (specifier.startsWith("node:")) return undefined;
  if (!specifier.startsWith("./") && !specifier.startsWith("../") && specifier !== "." && specifier !== "..") {
    return "bare or absolute module";
  }
  const resolved = posix.normalize(posix.join(posix.dirname(file), specifier)).replace(MODULE_EXTENSION, "");
  for (const folder of ["src/game/ui", "src/game/i18n", "src/game/persistence"]) {
    if (resolved === folder || resolved.startsWith(`${folder}/`)) return undefined;
  }
  const controller = file === UI_CONTROLLER_FILE;
  const core = /^src\/game\/core\/([^/]+)$/.exec(resolved);
  const coreList = controller
    ? UI_CONTROLLER_ALLOWED_CORE_MODULES
    : file === UI_GUESS_MODEL_FILE
      ? UI_GUESS_MODEL_ALLOWED_CORE_MODULES
      : file === UI_SETUP_MODEL_FILE
        ? UI_SETUP_MODEL_ALLOWED_CORE_MODULES
        : UI_SCREEN_ALLOWED_CORE_MODULES;
  if (core !== null && coreList.includes(core[1] as string)) return undefined;
  const ai = /^src\/game\/ai\/([^/]+)$/.exec(resolved);
  if (controller && ai !== null && UI_CONTROLLER_ALLOWED_AI_MODULES.includes(ai[1] as string)) return undefined;
  return `not an allowed module (${resolved})`;
}

/** Scans one file. `path` is relative to the repository root, e.g. `src/game/core/engine.ts`. */
export function scanSource(path: string, source: string): Violation[] {
  const file = normalizePath(path);
  const area = areaOf(file);
  const stripped = strip(source);
  const code = stripped.code;
  const violations: Violation[] = [];

  const lineAt = (index: number): number => {
    let line = 1;
    for (let k = 0; k < index; k++) if (code[k] === "\n") line++;
    return line;
  };
  const add = (rule: RuleId, index: number, match: string): void => {
    violations.push({ rule, file, line: lineAt(index), match });
  };
  // `{ document: 1 }` and `, window: x` are property names, not uses of the global.
  const isPropertyKey = (start: number, end: number): boolean => {
    let a = start - 1;
    while (a >= 0 && /\s/.test(code[a] as string)) a--;
    let b = end;
    while (b < code.length && /\s/.test(code[b] as string)) b++;
    return code[b] === ":" && (code[a] === "{" || code[a] === ",");
  };
  const scan = (rule: RuleId, patterns: readonly RegExp[]): void => {
    for (const pattern of patterns) {
      for (const m of code.matchAll(pattern)) {
        const index = m.index ?? 0;
        if (isPropertyKey(index, index + m[0].length)) continue;
        add(rule, index, m[0]);
      }
    }
  };

  // Import rules (specifiers come from the string tokens).
  for (const spec of importSpecifiers(stripped)) {
    if (spec.value.toLowerCase().includes("optical") && !OPTICAL_ALLOW_LIST.includes(file)) {
      add("optical-import", spec.index, spec.value);
    }
    if (area !== undefined && NODE_IMPORT_AREAS.has(area) && spec.value.startsWith("node:")) {
      add("node-import", spec.index, spec.value);
    }
    if (area === "ai" && AI_INTERNAL_IMPORT.test(spec.value)) {
      add("ai-internal-import", spec.index, spec.value);
    }
    if (area === "ai" && aiAllowListProblem(file, spec.value) !== undefined) {
      add("ai-allow-list", spec.index, spec.value);
    }
    if (area === "ui") {
      const internal = file === UI_CONTROLLER_FILE ? UI_CONTROLLER_INTERNAL_IMPORT : UI_SCREEN_INTERNAL_IMPORT;
      if (internal.test(spec.value)) add("ui-internal-import", spec.index, spec.value);
      if (uiAllowListProblem(file, spec.value) !== undefined) add("ui-allow-list", spec.index, spec.value);
    }
  }
  if (area === "ai" || area === "ui") scan(area === "ai" ? "ai-allow-list" : "ui-allow-list", [NON_LITERAL_IMPORT]);

  // Determinism and DOM isolation in core/ and ai/.
  if (area !== undefined && PURE_AREAS.has(area)) {
    scan("dom-global", [DOM_GLOBALS]);
    scan("nondeterminism", NONDETERMINISM);
  }

  // Network APIs everywhere except the service worker.
  if (file !== NETWORK_ALLOWED_FILE) scan("network-api", NETWORK);

  // Numeric score tables outside core/score.ts.
  if (file !== SCORE_TABLE_OWNER) {
    scan("score-table", [SCORE_TABLE]);
    // A quoted key keeps its text only in the raw source (string contents are blanked in `code`).
    for (const m of source.matchAll(SCORE_TABLE_QUOTED_KEY)) {
      const index = m.index ?? 0;
      if (code[index] === '"' || code[index] === "'") add("score-table", index, m[0]);
    }
  }

  return violations.sort((x, y) => x.line - y.line);
}

const SCANNED_EXTENSIONS = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE = /\.(?:test|spec)(?:-d)?\.[cm]?[jt]sx?$/; // includes type tests such as types.test-d.ts

function walk(root: string, dir: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(join(root, dir));
  } catch {
    return; // folder does not exist yet: nothing to scan
  }
  for (const name of entries.sort()) {
    if (name === "node_modules" || name === "dist") continue;
    const rel = `${dir}/${name}`;
    if (statSync(join(root, rel)).isDirectory()) walk(root, rel, out);
    else if (SCANNED_EXTENSIONS.test(name) && !TEST_FILE.test(name)) out.push(rel);
  }
}

/** Files scanned for a repository root: non-test files under src/game and the game scripts that exist. */
export function listScannedFiles(root: string): string[] {
  const files: string[] = [];
  walk(root, "src/game", files);
  for (const script of GAME_SCRIPTS) {
    try {
      if (statSync(join(root, script)).isFile()) files.push(script);
    } catch {
      // script not created yet
    }
  }
  return files;
}

export function scanTree(root: string): Violation[] {
  return listScannedFiles(root).flatMap((file) => scanSource(file, readFileSync(join(root, file), "utf8")));
}

const format = (vs: readonly Violation[]): string => vs.map((v) => `${v.file}:${v.line} [${v.rule}] ${v.match}`).join("\n");

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const rules = (path: string, source: string): RuleId[] => scanSource(path, source).map((v) => v.rule);

describe("boundary scan of the real tree", () => {
  it("has no violations (vacuous while the folders are empty)", () => {
    expect(format(scanTree(REPO_ROOT))).toBe("");
  });

  it("does not scan test files", () => {
    expect(listScannedFiles(REPO_ROOT).filter((f) => TEST_FILE.test(f))).toEqual([]);
  });

  it("returns no files and no violations for a root without src/game", () => {
    const root = mkdtempSync(join(tmpdir(), "boundary-empty-"));
    try {
      expect(listScannedFiles(root)).toEqual([]);
      expect(scanTree(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("fails on a planted violation in a temporary file", () => {
    const root = mkdtempSync(join(tmpdir(), "boundary-plant-"));
    try {
      mkdirSync(join(root, "src/game/core"), { recursive: true });
      writeFileSync(join(root, "src/game/core/planted.ts"), "export const r = Math.random();\n");
      writeFileSync(join(root, "src/game/core/planted.test.ts"), "export const r = Math.random();\n");
      writeFileSync(join(root, "src/game/core/planted.test-d.ts"), "export const r = Math.random();\n");
      const found = scanTree(root);
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ rule: "nondeterminism", file: "src/game/core/planted.ts", line: 1 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("rule: no import path containing 'optical'", () => {
  it("flags static, type, side-effect, re-export, dynamic and require forms", () => {
    const path = "src/game/sim/x.ts";
    expect(rules(path, `import { a } from "../../optical/codec";`)).toEqual(["optical-import"]);
    expect(rules(path, `import type { A } from '../../optical/types';`)).toEqual(["optical-import"]);
    expect(rules(path, `import "../../optical/side";`)).toEqual(["optical-import"]);
    expect(rules(path, `export { a } from "../../optical/codec";`)).toEqual(["optical-import"]);
    expect(rules(path, `const m = await import("../../optical/codec");`)).toEqual(["optical-import"]);
    expect(rules(path, `const m = require("../../optical/codec");`)).toEqual(["optical-import"]);
  });
  it("applies to the game scripts too", () => {
    expect(rules("scripts/simulate.ts", `import { a } from "../src/optical/fragments";`)).toEqual(["optical-import"]);
    expect(rules("scripts/build-sw.ts", `import { a } from "../src/optical/fragments";`)).toEqual(["optical-import"]);
  });
  it("allows only the parity test", () => {
    const src = `import { a } from "../../../optical/fragments";`;
    expect(rules("src/game/core/fragment-layout.parity.test.ts", src)).toEqual([]);
    expect(rules("src/game/core/other.parity.test.ts", src)).toEqual(["optical-import"]);
  });
  it("passes clean imports, comments and string mentions", () => {
    const path = "src/game/sim/x.ts";
    expect(rules(path, `import { a } from "../core/cards";`)).toEqual([]);
    expect(rules(path, `// import { a } from "../../optical/codec";\n/* optical */ const x = 1;`)).toEqual([]);
    expect(rules(path, `const label = "see src/optical for the optical module";`)).toEqual([]);
    expect(rules(path, `const o = { from: "optical" };`)).toEqual([]);
  });
});

describe("rule: no node: import in core/, ai/, persistence/, ui/", () => {
  it("flags node: imports in the four folders", () => {
    for (const area of ["core", "ai", "persistence", "ui"]) {
      expect(rules(`src/game/${area}/x.ts`, `import { readFileSync } from "node:fs";`)).toEqual(["node-import"]);
    }
    expect(rules("src/game/core/x.ts", `const fs = await import("node:fs");`)).toEqual(["node-import"]);
  });
  it("does not apply to sim/ or the game scripts", () => {
    expect(rules("src/game/sim/x.ts", `import { readFileSync } from "node:fs";`)).toEqual([]);
    expect(rules("scripts/build-sw.ts", `import { readFileSync } from "node:fs";`)).toEqual([]);
  });
  it("passes clean imports, comments and string mentions", () => {
    expect(rules("src/game/core/x.ts", `import { a } from "./cards";`)).toEqual([]);
    expect(rules("src/game/core/x.ts", `// import fs from "node:fs";\nconst s = "node:fs";`)).toEqual([]);
  });
});

describe("rule: no DOM globals in core/ and ai/", () => {
  const globals = ["window", "document", "localStorage", "navigator"];
  it("flags each global in core/ and ai/", () => {
    for (const g of globals) {
      expect(rules("src/game/core/x.ts", `const v = ${g};`)).toEqual(["dom-global"]);
      expect(rules("src/game/ai/x.ts", `const v = ${g}.x;`)).toEqual(["dom-global"]);
    }
    expect(rules("src/game/core/x.ts", `const v = globalThis.document;`)).toEqual(["dom-global"]);
  });
  it("does not apply to other folders", () => {
    for (const area of ["ui", "persistence", "sim", "i18n"]) {
      expect(rules(`src/game/${area}/x.ts`, `const v = window.localStorage;`)).toEqual([]);
    }
  });
  it("passes clean code, property names, comments and string mentions", () => {
    const path = "src/game/core/x.ts";
    expect(rules(path, `const v = 1; // uses window and document\n/* navigator */`)).toEqual([]);
    expect(rules(path, `const s = "localStorage"; const t = \`window \${1}\`;`)).toEqual([]);
    expect(rules(path, `const o = { window: 3, document: 4 }; const w = o.window;`)).toEqual([]);
    expect(rules(path, `const myWindow = 1; const documents = 2;`)).toEqual([]);
  });
});

describe("rule: no Math.random, Date, performance.now, crypto in core/ and ai/", () => {
  const fixtures: Record<string, string> = {
    "Math.random": `const r = Math.random();`,
    "new Date": `const d = new Date();`,
    "Date.now": `const t = Date.now();`,
    "performance.now": `const t = performance.now();`,
    crypto: `const a = crypto.getRandomValues(new Uint8Array(1));`,
    "globalThis.crypto": `const a = globalThis.crypto;`,
  };
  it("flags each construct in core/ and ai/", () => {
    for (const [name, src] of Object.entries(fixtures)) {
      expect(rules("src/game/core/x.ts", src), name).toEqual(["nondeterminism"]);
      expect(rules("src/game/ai/x.ts", src), name).toEqual(["nondeterminism"]);
    }
  });
  it("does not apply to sim/, ui/ or scripts", () => {
    expect(rules("src/game/sim/x.ts", `const t = Date.now() + performance.now();`)).toEqual([]);
    expect(rules("src/game/ui/x.ts", `const r = Math.random();`)).toEqual([]);
    expect(rules("scripts/simulate.ts", `const t = performance.now();`)).toEqual([]);
  });
  it("passes clean code, comments and string mentions", () => {
    const path = "src/game/core/x.ts";
    expect(rules(path, `const next = mulberry32(seed)();`)).toEqual([]);
    expect(rules(path, `// never call Math.random or Date.now here\n/** crypto */`)).toEqual([]);
    expect(rules(path, `const s = "Math.random, Date, performance.now, crypto";`)).toEqual([]);
    expect(rules(path, `const validate = 1; const updated = 2; const o = { Date: 1 };`)).toEqual([]);
  });
});

describe("rule: ai/ must not import core/state, engine, deck, replay, rules", () => {
  it("flags each internal module, with or without extension and for type imports", () => {
    for (const m of ["state", "engine", "deck", "replay", "rules"]) {
      // The modules are also outside the allow-list, so the additive rule `ai-allow-list` reports them too.
      const both: RuleId[] = ["ai-internal-import", "ai-allow-list"];
      expect(rules("src/game/ai/x.ts", `import { a } from "../core/${m}";`), m).toEqual(both);
      expect(rules("src/game/ai/x.ts", `import type { A } from "../core/${m}.js";`), m).toEqual(both);
      expect(rules("src/game/ai/x.ts", `import { a } from "../core/${m}.ts";`), m).toEqual(both);
    }
  });
  it("does not apply outside ai/", () => {
    expect(rules("src/game/sim/x.ts", `import { a } from "../core/engine";`)).toEqual([]);
    expect(rules("src/game/core/x.ts", `import { a } from "./state";`)).toEqual([]);
  });
  it("passes the allowed core modules, comments and string mentions", () => {
    const path = "src/game/ai/x.ts";
    for (const m of AI_ALLOWED_CORE_MODULES) {
      expect(rules(path, `import { a } from "../core/${m}";`), m).toEqual([]);
    }
    // `statehelper` is not matched by the five bans (prefix collision with `state`); only the allow-list rejects it.
    expect(rules(path, `import { a } from "../core/statehelper";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `// import { a } from "../core/engine";\nconst s = "../core/state";`)).toEqual([]);
  });
});

describe("rule: ai/ may import only ai/ and the allowed core modules (ai-allow-list)", () => {
  const path = "src/game/ai/x.ts";

  it("lists exactly the modules of the design table", () => {
    expect([...AI_ALLOWED_CORE_MODULES].sort()).toEqual(
      ["board", "cards", "fragment-layout", "geometry", "prng", "score", "types", "view"],
    );
  });
  it("flags a core module outside the list, such as core/turn", () => {
    expect(rules(path, `import { nextSeat } from "../core/turn";`)).toEqual(["ai-allow-list"]);
    for (const m of ["turn", "composite-code", "seed", "draw", "ranking", "schematic"]) {
      expect(rules(path, `import { a } from "../core/${m}";`), m).toEqual(["ai-allow-list"]);
    }
  });
  it("resolves paths: extensions, ./ segments, backslashes, deeper folders and parent folders", () => {
    for (const spec of ["../core/turn.ts", "./../core/turn", "../core/turn.js", "../ai/../core/turn", "../core/./turn"]) {
      expect(rules(path, `import { a } from "${spec}";`), spec).toEqual(["ai-allow-list"]);
    }
    expect(rules(path, `import { a } from "..\\core\\turn";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "../core/view/extra";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "../core";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "..";`)).toEqual(["ai-allow-list"]);
    // an allowed module reached through a roundabout path or with an extension is still allowed
    expect(rules(path, `import { a } from "../ai/../core/view.ts";`)).toEqual([]);
    expect(rules(path, `import { a } from "./../core/types";`)).toEqual([]);
  });
  it("resolves relative to the importing file in a nested ai/ folder", () => {
    const nested = "src/game/ai/sub/y.ts";
    expect(rules(nested, `import { a } from "../../core/view";`)).toEqual([]);
    expect(rules(nested, `import { a } from "../../core/turn";`)).toEqual(["ai-allow-list"]);
    expect(rules(nested, `import { a } from "../core/turn";`)).toEqual([]); // src/game/ai/core/turn: inside ai/
    expect(rules(nested, `import { a } from "../strategy";`)).toEqual([]);
  });
  it("flags other game folders, optical, node: and bare or absolute modules", () => {
    for (const spec of ["../ui/store", "../persistence/storage", "../i18n/index", "../sim/play-game", "../../../scripts/simulate"]) {
      expect(rules(path, `import { a } from "${spec}";`), spec).toEqual(["ai-allow-list"]);
    }
    expect(rules(path, `import { a } from "fast-check";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "/abs/module";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "https://x.example/m.js";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `import { a } from "../../optical/codec";`)).toEqual(["optical-import", "ai-allow-list"]);
    expect(rules(path, `import { readFileSync } from "node:fs";`)).toEqual(["node-import"]); // reported once
  });
  it("keeps the five bans: core/engine fails under both rules", () => {
    expect(rules(path, `import { reduce } from "../core/engine";`)).toEqual(["ai-internal-import", "ai-allow-list"]);
  });
  it("passes allowed core modules and ai/ siblings, type-only and value imports alike", () => {
    expect(rules(path, `import { legalCellsFor } from "../core/view";`)).toEqual([]);
    expect(rules(path, `import type { PlayerView } from "../core/view";`)).toEqual([]);
    expect(rules(path, `import { type CardId, mulberry32 } from "../core/prng";`)).toEqual([]);
    expect(rules(path, `import { enumeratePlacements } from "./strategy";`)).toEqual([]);
    expect(rules(path, `import "./side-effect";`)).toEqual([]);
    expect(rules(path, `export { a } from "./strategy";`)).toEqual([]);
    expect(rules(path, `export * from "../core/types";`)).toEqual([]);
  });
  it("treats type-only imports and re-exports like value imports", () => {
    expect(rules(path, `import type { A } from "../core/turn";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `export type { A } from "../core/turn";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `export * from "../core/turn";`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `type T = typeof import("../core/turn");`)).toEqual(["ai-allow-list"]);
  });
  it("flags dynamic import and require forms, including a target that cannot be read", () => {
    expect(rules(path, `const m = await import("../core/turn");`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `const m = require("../core/turn");`)).toEqual(["ai-allow-list"]);
    expect(rules(path, `const m = await import(target);`)).toEqual(["ai-allow-list"]);
    expect(rules(path, "const m = await import(`../core/${name}`);")).toEqual(["ai-allow-list"]);
    expect(rules(path, `const m = await import("../core/view");`)).toEqual([]);
    expect(rules(path, `const m = obj.require(x); const important = 1;`)).toEqual([]);
  });
  it("does not apply outside ai/", () => {
    expect(rules("src/game/sim/x.ts", `import { a } from "../core/turn";`)).toEqual([]);
    expect(rules("src/game/core/x.ts", `import { a } from "fast-check";`)).toEqual([]);
  });
  it("ignores comments and strings that mention forbidden modules", () => {
    expect(rules(path, `// import { a } from "../core/turn";\n/* ../ui/store */ const s = "../core/turn"; const o = { from: "../sim/x" };`)).toEqual([]);
  });
  it("reports the file, line and specifier", () => {
    const found = scanSource("src\\game\\ai\\x.ts", `const a = 1;\nimport { n } from "../core/turn";`);
    expect(found).toEqual([{ rule: "ai-allow-list", file: "src/game/ai/x.ts", line: 2, match: "../core/turn" }]);
  });
  it("scans the production files of a real ai/ folder and skips its test files", () => {
    const root = mkdtempSync(join(tmpdir(), "boundary-ai-"));
    try {
      mkdirSync(join(root, "src/game/ai"), { recursive: true });
      writeFileSync(join(root, "src/game/ai/ok.ts"), `import { a } from "../core/view";\nimport { b } from "./other";\n`);
      writeFileSync(join(root, "src/game/ai/bad.ts"), `import { c } from "../core/turn";\n`);
      writeFileSync(join(root, "src/game/ai/bad.test.ts"), `import { c } from "../core/turn";\n`);
      const found = scanTree(root);
      expect(found).toEqual([{ rule: "ai-allow-list", file: "src/game/ai/bad.ts", line: 1, match: "../core/turn" }]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("rule: no fetch, XMLHttpRequest, WebSocket, sendBeacon outside ui/public/sw.js", () => {
  const fixtures: Record<string, string> = {
    fetch: `const r = await fetch("/x");`,
    "window.fetch": `const r = window.fetch("/x");`,
    XMLHttpRequest: `const x = new XMLHttpRequest();`,
    WebSocket: `const s = new WebSocket("ws://x");`,
    sendBeacon: `navigator.sendBeacon("/x");`,
  };
  it("flags each API in every other folder and in game scripts", () => {
    for (const [name, src] of Object.entries(fixtures)) {
      expect(rules("src/game/ui/controller.ts", src), name).toContain("network-api");
      expect(rules("src/game/persistence/x.ts", src), name).toContain("network-api");
      expect(rules("src/game/sim/x.ts", src), name).toContain("network-api");
      expect(rules("scripts/simulate.ts", src), name).toContain("network-api");
    }
  });
  it("allows the service worker file only", () => {
    const sw = `self.addEventListener("fetch", (e) => e.respondWith(fetch(e.request)));`;
    expect(rules("src/game/ui/public/sw.js", sw)).toEqual([]);
    expect(rules("src/game/ui/public/other.js", sw)).toEqual(["network-api"]);
    expect(rules("src/game/ui/pwa-register.ts", `fetch("./sw.js");`)).toEqual(["network-api"]);
  });
  it("passes clean code, property names, comments and string mentions", () => {
    const path = "src/game/ui/x.ts";
    expect(rules(path, `// no fetch, XMLHttpRequest, WebSocket or sendBeacon here`)).toEqual([]);
    expect(rules(path, `const s = "fetch"; addEventListener("fetch", f);`)).toEqual([]);
    expect(rules(path, `const o = { fetch: 1 }; const prefetch = 2; const fetched = 3;`)).toEqual([]);
  });
});

describe("rule: numeric score tables only in core/score.ts", () => {
  it("flags array literals assigned to rewardByError", () => {
    expect(rules("src/game/core/engine.ts", `const c = { rewardByError: [6, 4, 3], handEmptyBonus: 3 };`)).toEqual(["score-table"]);
    expect(rules("src/game/ai/x.ts", `let rewardByError = [1, 2];`)).toEqual(["score-table"]);
    expect(rules("src/game/persistence/x.ts", `const c = { "rewardByError": [6, 4] };`)).toEqual(["score-table"]);
    expect(rules("scripts/simulate.ts", `const c = { rewardByError : [6] };`)).toEqual(["score-table"]);
  });
  it("allows core/score.ts as the only owner", () => {
    expect(rules("src/game/core/score.ts", `const c = { rewardByError: [6, 4, 3, 2, 1] };`)).toEqual([]);
  });
  it("passes type declarations, reads, comments and string mentions", () => {
    const path = "src/game/core/types.ts";
    expect(rules(path, `export interface ScoreConfig { readonly rewardByError: readonly number[] }`)).toEqual([]);
    expect(rules(path, `const v = config.rewardByError[0]; const n = cfg.rewardByError.length;`)).toEqual([]);
    expect(rules(path, `// rewardByError: [6, 4, 3, 2, 1]\n/* rewardByError = [1] */`)).toEqual([]);
    expect(rules(path, `const s = "rewardByError: [6, 4]";`)).toEqual([]);
  });
});

describe("comment and string stripping", () => {
  it("ignores line, block and doc comments", () => {
    const src = `/**\n * Math.random Date window fetch\n */\n// import x from "optical"\nconst a = 1; /* crypto */`;
    expect(rules("src/game/core/x.ts", src)).toEqual([]);
  });
  it("ignores single, double and template strings, including escapes and substitutions", () => {
    const src = [
      `const a = 'it\\'s Math.random';`,
      `const b = "say \\"Date\\" window";`,
      "const c = `Date ${1 + 1} document`;",
    ].join("\n");
    expect(rules("src/game/core/x.ts", src)).toEqual([]);
  });
  it("still scans code inside template substitutions", () => {
    expect(rules("src/game/core/x.ts", "const a = `n ${Math.random()} n`;")).toEqual(["nondeterminism"]);
    expect(rules("src/game/core/x.ts", "const a = `${ {a: 1}.a } ${Date.now()}`;")).toEqual(["nondeterminism"]);
  });
  it("ignores regex literals and still handles division", () => {
    expect(rules("src/game/core/x.ts", `const re = /Math\\.random|Date|window/g; const q = 4 / 2;`)).toEqual([]);
    expect(rules("src/game/core/x.ts", `const r = a / b; const t = Date.now() / 2;`)).toEqual(["nondeterminism"]);
    expect(rules("src/game/core/x.ts", `const q = x.split(/[/]/); const d = Date.now();`)).toEqual(["nondeterminism"]);
  });
  it("keeps import specifiers visible although strings are stripped", () => {
    expect(rules("src/game/core/x.ts", `import { a } from "node:fs"; const s = "node:fs";`)).toEqual(["node-import"]);
  });
  it("reports file, line and match", () => {
    const found = scanSource("src\\game\\core\\x.ts", `const a = 1;\n\nconst r = Math.random();`);
    expect(found).toEqual([{ rule: "nondeterminism", file: "src/game/core/x.ts", line: 3, match: "Math.random" }]);
  });
});

describe("planted violations (evidence that the scan can fail)", () => {
  it("reports one violation per planted rule", () => {
    const planted: [string, string, RuleId][] = [
      ["src/game/core/x.ts", `import { a } from "../../optical/codec";`, "optical-import"],
      ["src/game/ui/x.ts", `import { a } from "node:path";`, "node-import"],
      ["src/game/ai/x.ts", `const w = window.innerWidth;`, "dom-global"],
      ["src/game/core/x.ts", `const r = Math.random();`, "nondeterminism"],
      ["src/game/ai/x.ts", `import { nextSeat } from "../core/turn";`, "ai-allow-list"],
      ["src/game/sim/x.ts", `fetch("/leak");`, "network-api"],
      ["src/game/core/rules.ts", `const t = { rewardByError: [9, 9] };`, "score-table"],
    ];
    for (const [path, src, rule] of planted) {
      expect(rules(path, src), `${path}: ${src}`).toEqual([rule]);
    }
  });
  it("reports the five bans together with the allow-list rule", () => {
    expect(rules("src/game/ai/x.ts", `import { reduce } from "../core/engine";`)).toEqual(["ai-internal-import", "ai-allow-list"]);
  });
});

describe("rule: ui/ screens must not import core/state, engine, deck, replay, rules; only the controller may (task 16.2)", () => {
  const screen = "src/game/ui/screens/x.ts";
  const controller = UI_CONTROLLER_FILE;

  it("lists the allow-lists of the design table and the documented additions", () => {
    expect([...UI_SCREEN_ALLOWED_CORE_MODULES].sort()).toEqual(["types", "view"]);
    expect([...UI_CONTROLLER_ALLOWED_CORE_MODULES].sort()).toEqual([
      "engine",
      "fragment-layout",
      "prng",
      "replay",
      "seed",
      "state",
      "types",
      "view",
    ]);
    expect([...UI_CONTROLLER_ALLOWED_AI_MODULES].sort()).toEqual(["registry", "strategy"]);
    expect(UI_CONTROLLER_FILE).toBe("src/game/ui/controller.ts");
  });
  it("flags a screen importing core/engine or core/state, under both ui rules", () => {
    const both: RuleId[] = ["ui-internal-import", "ui-allow-list"];
    expect(rules(screen, `import { reduce } from "../../core/engine";`)).toEqual(both);
    expect(rules(screen, `import { newGame } from "../../core/state";`)).toEqual(both);
    for (const m of ["deck", "replay", "rules"]) {
      expect(rules(screen, `import { a } from "../../core/${m}";`), m).toEqual(both);
    }
  });
  it("treats type-only imports and re-exports as imports: a screen may not even name GameState", () => {
    const both: RuleId[] = ["ui-internal-import", "ui-allow-list"];
    expect(rules(screen, `import type { GameState } from "../../core/state";`)).toEqual(both);
    expect(rules(screen, `import { type GameState } from "../../core/state";`)).toEqual(both);
    expect(rules(screen, `export type { GameState } from "../../core/state";`)).toEqual(both);
    expect(rules(screen, `type S = import("../../core/state").GameState;`)).toEqual(both);
  });
  it("normalizes relative paths, extensions and backslashes", () => {
    const both: RuleId[] = ["ui-internal-import", "ui-allow-list"];
    for (const spec of ["../../core/engine", "../../core/engine.ts", "../../core/engine.js", "./../../core/engine"]) {
      expect(rules(screen, `import { a } from "${spec}";`), spec).toEqual(both);
    }
    // a roundabout path to an allowed module is allowed; to a forbidden module is still caught by the allow-list
    expect(rules(screen, `import { a } from "../../ui/../core/view";`)).toEqual([]);
    expect(rules(screen, `import { a } from "../../ui/../core/turn";`)).toEqual(["ui-allow-list"]);
    expect(rules(screen, `import { a } from "..\\..\\core\\engine";`)).toEqual(["ui-allow-list"]); // backslashes: not a relative specifier
    // from ui/x.ts one level up is src/game: the same text names a different folder
    expect(rules("src/game/ui/x.ts", `import { a } from "../core/engine";`)).toEqual(["ui-internal-import", "ui-allow-list"]);
    // src/core/engine is outside src/game, and the specifier text still names core/engine
    expect(rules("src/game/ui/x.ts", `import { a } from "../../core/turn";`)).toEqual(["ui-allow-list"]);
  });
  it("lets the controller import core/state and core/engine, but not core/deck or core/rules", () => {
    expect(rules(controller, `import { reduce, actingSeats } from "../core/engine";`)).toEqual([]);
    expect(rules(controller, `import { newGame } from "../core/state";`)).toEqual([]);
    expect(rules(controller, `import type { GameState } from "../core/state";`)).toEqual([]);
    expect(rules(controller, `import { viewFor } from "../core/view";`)).toEqual([]);
    expect(rules(controller, `import type { Action } from "../core/types";`)).toEqual([]);
    expect(rules(controller, `import { mix32 } from "../core/prng";`)).toEqual([]);
    expect(rules(controller, `import { getStrategy } from "../ai/registry";`)).toEqual([]);
    expect(rules(controller, `import type { AIStrategy } from "../ai/strategy";`)).toEqual([]);
    expect(rules(controller, `import { a } from "../core/deck";`)).toEqual(["ui-internal-import", "ui-allow-list"]);
    expect(rules(controller, `import { a } from "../core/rules";`)).toEqual(["ui-internal-import", "ui-allow-list"]);
  });
  it("lets the controller import nextGate and GateModel from ui/screens/privacy-gate (task 19.4): ui/ siblings are already allowed, no new entry is needed", () => {
    expect(rules(controller, `import { nextGate } from "./screens/privacy-gate";`)).toEqual([]);
    expect(rules(controller, `import type { GateModel } from "./screens/privacy-gate";`)).toEqual([]);
    // the store takes only the GatePurpose type from it, and still may not reach the engine or the state
    expect(rules("src/game/ui/store.ts", `import type { GatePurpose } from "./screens/privacy-gate";`)).toEqual([]);
    expect(rules("src/game/ui/store.ts", `import { reduce } from "../core/engine";`)).toEqual(["ui-internal-import", "ui-allow-list"]);
    expect(rules("src/game/ui/screens/game.ts", `import { newGame } from "../../core/state";`)).toEqual(["ui-internal-import", "ui-allow-list"]);
  });
  it("keeps sim/ and the other ai/ modules out of the controller (the decision seed is re-derived)", () => {
    expect(rules(controller, `import { decisionSeed } from "../sim/play-game";`)).toEqual(["ui-allow-list"]);
    expect(rules(controller, `import { a } from "../ai/heuristic";`)).toEqual(["ui-allow-list"]);
    expect(rules(controller, `import { a } from "../core/turn";`)).toEqual(["ui-allow-list"]);
  });
  it("is the only exemption: another file named controller.ts is a screen", () => {
    expect(rules("src/game/ui/screens/controller.ts", `import { reduce } from "../../core/engine";`)).toEqual([
      "ui-internal-import",
      "ui-allow-list",
    ]);
    expect(rules("src/game/ui/components/controller.ts", `import { reduce } from "../../core/engine";`)).toEqual([
      "ui-internal-import",
      "ui-allow-list",
    ]);
  });
  it("passes what a screen may import: core/view, core/types, i18n, ui/ siblings, persistence/", () => {
    expect(rules(screen, `import { legalCellsFor } from "../../core/view";`)).toEqual([]);
    expect(rules(screen, `import type { PlayerView } from "../../core/view";`)).toEqual([]);
    expect(rules(screen, `import type { CardId } from "../../core/types";`)).toEqual([]);
    expect(rules(screen, `import { t } from "../../i18n";`)).toEqual([]);
    expect(rules(screen, `import { h } from "../dom";`)).toEqual([]);
    expect(rules(screen, `import type { AppModel } from "../store";`)).toEqual([]);
    expect(rules(screen, `import { a } from "../../persistence/storage";`)).toEqual([]);
    expect(rules(screen, `import "./board.css";`)).toEqual([]);
    expect(rules("src/game/ui/main.ts", `import { mountApp } from "./controller";`)).toEqual([]);
  });
  it("flags other modules from a screen: core/turn, ai/, sim/, bare and absolute modules", () => {
    for (const spec of ["../../core/turn", "../../core/composite-code", "../../ai/registry", "../../sim/play-game"]) {
      expect(rules(screen, `import { a } from "${spec}";`), spec).toEqual(["ui-allow-list"]);
    }
    expect(rules(screen, `import { a } from "lodash";`)).toEqual(["ui-allow-list"]);
    expect(rules(screen, `import { a } from "/abs/module";`)).toEqual(["ui-allow-list"]);
    expect(rules(screen, `import { a } from "../../../optical/codec";`)).toEqual(["optical-import", "ui-allow-list"]);
    expect(rules(screen, `import { readFileSync } from "node:fs";`)).toEqual(["node-import"]); // reported once
  });
  it("flags dynamic import and require forms, including a target that cannot be read", () => {
    expect(rules(screen, `const m = await import("../../core/engine");`)).toEqual(["ui-internal-import", "ui-allow-list"]);
    expect(rules(screen, `const m = require("../../core/state");`)).toEqual(["ui-internal-import", "ui-allow-list"]);
    expect(rules(screen, `const m = await import(target);`)).toEqual(["ui-allow-list"]);
    expect(rules(screen, `const m = await import("../../core/view");`)).toEqual([]);
  });
  it("ignores comments and strings that mention the modules", () => {
    expect(rules(screen, `// import { reduce } from "../../core/engine";\n/* core/state */ const s = "../../core/engine"; const o = { from: "../../core/state" };`)).toEqual([]);
    expect(rules(screen, "const text = `see core/engine and core/state`;")).toEqual([]);
  });
  it("does not apply outside ui/", () => {
    expect(rules("src/game/sim/x.ts", `import { reduce } from "../core/engine";`)).toEqual([]);
    expect(rules("src/game/i18n/x.ts", `import { reduce } from "../core/engine";`)).toEqual([]);
  });
  it("reports the file, line and specifier", () => {
    const found = scanSource("src\\game\\ui\\screens\\x.ts", `const a = 1;\nimport { n } from "../../core/state";`);
    expect(found).toEqual([
      { rule: "ui-internal-import", file: "src/game/ui/screens/x.ts", line: 2, match: "../../core/state" },
      { rule: "ui-allow-list", file: "src/game/ui/screens/x.ts", line: 2, match: "../../core/state" },
    ]);
  });
  it("scans the production files of a real ui/ folder and skips its test files", () => {
    const root = mkdtempSync(join(tmpdir(), "boundary-ui-"));
    try {
      mkdirSync(join(root, "src/game/ui/screens"), { recursive: true });
      writeFileSync(join(root, "src/game/ui/controller.ts"), `import { reduce } from "../core/engine";\n`);
      writeFileSync(join(root, "src/game/ui/screens/ok.ts"), `import { a } from "../../core/view";\n`);
      writeFileSync(join(root, "src/game/ui/screens/bad.ts"), `import { reduce } from "../../core/engine";\n`);
      writeFileSync(join(root, "src/game/ui/screens/bad.test.ts"), `import { reduce } from "../../core/engine";\n`);
      const found = scanTree(root);
      expect(found.map((v) => `${v.file} ${v.rule}`)).toEqual([
        "src/game/ui/screens/bad.ts ui-internal-import",
        "src/game/ui/screens/bad.ts ui-allow-list",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("keeps the existing ui/ rules: node: and network APIs are still flagged", () => {
    expect(rules(controller, `import { a } from "node:fs";`)).toEqual(["node-import"]);
    expect(rules(controller, `const r = fetch("/x");`)).toEqual(["network-api"]);
    expect(rules(screen, `const v = window.localStorage; const t = Date.now();`)).toEqual([]); // DOM globals are allowed in ui/
  });
});

describe("rule: only the guess and setup models may import core/score", () => {
  const score = (depth: string): string => `import { validateGuess, GUESS_MIN, GUESS_MAX } from "${depth}core/score";`;

  it("lists core/types, core/view and core/score for the Guess model and nothing else", () => {
    expect(UI_GUESS_MODEL_FILE).toBe("src/game/ui/guess-model.ts");
    expect([...UI_GUESS_MODEL_ALLOWED_CORE_MODULES].sort()).toEqual(["score", "types", "view"]);
  });
  it("lets the Guess model import core/score, with or without extension", () => {
    expect(rules(UI_GUESS_MODEL_FILE, score("../"))).toEqual([]);
    expect(rules(UI_GUESS_MODEL_FILE, `import { validateGuess } from "../core/score.ts";`)).toEqual([]);
    expect(rules(UI_GUESS_MODEL_FILE, `import type { PlayerView } from "../core/view";`)).toEqual([]);
  });
  it("keeps the engine and the other core modules out of the Guess model", () => {
    for (const m of ["state", "engine", "deck", "replay", "rules"]) {
      expect(rules(UI_GUESS_MODEL_FILE, `import { a } from "../core/${m}";`), m).toEqual(["ui-internal-import", "ui-allow-list"]);
    }
    expect(rules(UI_GUESS_MODEL_FILE, `import { a } from "../core/fragment-layout";`)).toEqual(["ui-allow-list"]);
    expect(rules(UI_GUESS_MODEL_FILE, `import { a } from "../core/cards";`)).toEqual(["ui-allow-list"]);
  });
  it("fails a screen, a component, the draft, the store and another file named guess-model.ts that import core/score", () => {
    expect(rules("src/game/ui/screens/guess-entry.ts", score("../../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/screens/privacy-gate.ts", score("../../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/components/hand.ts", score("../../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/placement-draft.ts", score("../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/store.ts", score("../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/screens/guess-model.ts", score("../../"))).toEqual(["ui-allow-list"]);
  });
  it("allows core/seed for the controller only (task 19.1): a screen or other ui/ file may not parse seeds", () => {
    expect(rules(UI_CONTROLLER_FILE, `import { parseSeed } from "../core/seed";`)).toEqual([]);
    expect(rules("src/game/ui/screens/setup.ts", `import { parseSeed } from "../../core/seed";`)).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/setup-model.ts", `import { parseSeed } from "../core/seed";`)).toEqual(["ui-allow-list"]);
  });
  it("gives the controller no extra module for this: it keeps its own list", () => {
    expect(UI_CONTROLLER_ALLOWED_CORE_MODULES).not.toContain("score");
    expect(rules(UI_CONTROLLER_FILE, score("../"))).toEqual(["ui-allow-list"]);
  });
  it("the real guess-model.ts imports core/score, core/types and core/view only; only the setup model also imports core/score", () => {
    const specifiers = importSpecifiers(strip(readFileSync(join(REPO_ROOT, UI_GUESS_MODEL_FILE), "utf8"))).map((s) => s.value);
    expect([...new Set(specifiers)].sort()).toEqual(["../core/score", "../core/types", "../core/view"]);
    const files = listScannedFiles(REPO_ROOT).filter((f) => f.startsWith("src/game/ui/") && f !== UI_GUESS_MODEL_FILE);
    for (const file of files) {
      const found = importSpecifiers(strip(readFileSync(join(REPO_ROOT, file), "utf8"))).map((s) => s.value);
      expect(found.filter((s) => /core\/score/.test(s)), file).toEqual(file === UI_SETUP_MODEL_FILE ? ["../core/score"] : []);
    }
  });
});

describe("rule: only ui/controller.ts may import core/fragment-layout (task 17.4)", () => {
  const controller = UI_CONTROLLER_FILE;
  const fragment = (depth: string): string => `import { rotationChangesCorners } from "${depth}core/fragment-layout";`;

  it("lets the controller import core/fragment-layout, with or without extension", () => {
    expect(rules(controller, fragment("../"))).toEqual([]);
    expect(rules(controller, `import { rotationChangesCorners } from "../core/fragment-layout.ts";`)).toEqual([]);
    expect(rules(controller, `import type { Corner } from "../core/types";`)).toEqual([]);
  });
  it("fails a screen, a component, the draft module and the gesture module that import core/fragment-layout", () => {
    expect(rules("src/game/ui/screens/game.ts", fragment("../../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/components/hand.ts", fragment("../../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/placement-draft.ts", fragment("../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/pointer-gesture.ts", fragment("../"))).toEqual(["ui-allow-list"]);
    expect(rules("src/game/ui/store.ts", fragment("../"))).toEqual(["ui-allow-list"]);
  });
  it("keeps the other ui/ files limited to core/view and core/types", () => {
    for (const file of ["src/game/ui/placement-draft.ts", "src/game/ui/pointer-gesture.ts", "src/game/ui/components/hand.ts"]) {
      const up = file.split("/").length - 3; // folders between the file and src/game
      const prefix = "../".repeat(up);
      expect(rules(file, `import { legalCellsFor } from "${prefix}core/view";`), file).toEqual([]);
      expect(rules(file, `import type { CardId } from "${prefix}core/types";`), file).toEqual([]);
      expect(rules(file, `import { a } from "${prefix}core/cards";`), file).toEqual(["ui-allow-list"]);
      expect(rules(file, `import { reduce } from "${prefix}core/engine";`), file).toEqual(["ui-internal-import", "ui-allow-list"]);
    }
  });
  it("the real pointer-gesture.ts imports core/types only", () => {
    const text = readFileSync(join(REPO_ROOT, "src/game/ui/pointer-gesture.ts"), "utf8");
    const specifiers = importSpecifiers(strip(text)).map((s) => s.value);
    expect(specifiers).toEqual(["../core/types"]);
  });
  it("the real placement-draft.ts imports core/types and core/view only", () => {
    const text = readFileSync(join(REPO_ROOT, "src/game/ui/placement-draft.ts"), "utf8");
    const specifiers = importSpecifiers(strip(text)).map((s) => s.value);
    expect([...new Set(specifiers)].sort()).toEqual(["../core/types", "../core/view"]); // a value and a type import of core/view
  });
  it("the real ui/ files other than controller.ts do not import core/fragment-layout", () => {
    const files = listScannedFiles(REPO_ROOT).filter((f) => f.startsWith("src/game/ui/") && f !== UI_CONTROLLER_FILE);
    expect(files.length).toBeGreaterThan(3);
    for (const file of files) {
      const specifiers = importSpecifiers(strip(readFileSync(join(REPO_ROOT, file), "utf8"))).map((s) => s.value);
      expect(specifiers.filter((s) => s.includes("fragment-layout")), file).toEqual([]);
    }
  });
});
