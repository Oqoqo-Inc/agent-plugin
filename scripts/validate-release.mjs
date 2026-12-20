import assert from "node:assert/strict";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC_REPOSITORY = "https://github.com/Oqoqo-Inc/agent-plugin";
const PLUGIN_NAME = "oqoqo";
const MARKETPLACE_NAME = "oqoqo";
const PRODUCTION_MCP_URL = "https://mcp.oqoqo.ai/mcp";
// Anthropic's directory publishes the Claude package at this fixed path, and
// holds each version whose text changed for an appeal, so the path is the
// directory's copy alone and changes only when someone means to appeal
// (pnpm sync:directory). Claude Code and the Grok Build terminal app install
// our marketplace's copy instead, which every release updates.
export const CLAUDE_DIRECTORY_ROOT = "distributions/claude-code/plugins/oqoqo";
const CLAUDE_MARKETPLACE_ROOT = "distributions/claude-code/marketplace/oqoqo";
// A regenerated directory copy names this marketplace in its plugin header,
// so the server tells it apart from our marketplace's copies.
export const CLAUDE_DIRECTORY_MARKETPLACE = "claude-directory";
// The release the live directory copy reports, as oqoqo@oqoqo/<release>: the
// entry it was published with. While it is live, the server can't tell it
// from our marketplace's copy of that release, so release-support.json can't
// raise recommendedFrom or supportedFrom above it. Set it to null once the
// directory publishes a copy whose header names CLAUDE_DIRECTORY_MARKETPLACE.
export const CLAUDE_SERVER_HEADER_VERSION = "1.3.38";
// Anthropic's directory holds a plugin version for an appeal when its text has
// any of these, anywhere in its folder, the README and plugin.json included.
// Its check matches words, so prose that only mentions one counts too. pnpm
// sync:directory lists them, for the appeal.
export const DIRECTORY_REFUSED_TEXT = [
  [/https?:\/\//, "a web address"],
  [
    /\b(?:curl|wget|npm|npx|pnpm|yarn|pipx?|pip3|uvx?|brew|apt-get|sudo|chmod)\b/i,
    "an install, download, or shell command",
  ],
  [/```(?:sh|bash|shell|zsh|console)\b/i, "a shell code block"],
  // Not after "(", so CSS custom properties such as var(--chart-1) pass.
  [/(?:^|[\s`])--[a-z][a-z-]*/im, "a command-line option"],
  [/\$\{?[A-Za-z_]/, "a variable"],
  [
    /\.mcp\.json|settings(?:\.local)?\.json|\.env\b|credentials\.json|\b(?:CLAUDE|AGENTS)\.md\b/i,
    "a settings, credentials, or agent file name",
  ],
  [
    /\b(?:SessionStart|SessionEnd|PreToolUse|PostToolUse|UserPromptSubmit|PreCompact|SubagentStop)\b/,
    "a hook name",
  ],
  [/&#?[A-Za-z0-9]+;/, "a character code"],
];
export const SKILL_NAMES = [
  "product-eval-authoring",
  "product-eval-results",
  "product-eval-setup",
  "product-eval-tasks",
  "visualize-results",
];
const SKILL_FIELDS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
]);
// The packages each release updates carry the same skills. The directory's
// copy keeps the skills of the version it was made from.
const SKILL_ROOTS = [
  "skills",
  "plugins/oqoqo/skills",
  "distributions/openai/plugins/oqoqo/skills",
  `${CLAUDE_MARKETPLACE_ROOT}/skills`,
];
const CLAUDE_PACKAGE_FILES = [
  ".claude-plugin/plugin.json",
  ".mcp.json",
  "README.md",
  ".claude-plugin/icon.png",
];
const REQUIRED_FILES = [
  ".agents/plugins/marketplace.json",
  ".claude-plugin/marketplace.json",
  ".cursor-plugin/marketplace.json",
  ".github/plugin/marketplace.json",
  ...[CLAUDE_MARKETPLACE_ROOT, CLAUDE_DIRECTORY_ROOT].flatMap((root) =>
    CLAUDE_PACKAGE_FILES.map((file) => `${root}/${file}`),
  ),
  "distributions/openai/plugins/oqoqo/.codex-plugin/plugin.json",
  "distributions/openai/plugins/oqoqo/.mcp.json",
  "distributions/openai/plugins/oqoqo/assets/oqoqo-logo.png",
  "LICENSE",
  "plugins/oqoqo/.antigravity-plugin/plugin.json",
  "plugins/oqoqo/.mcp.json",
  "plugins/oqoqo/README.md",
  "plugins/oqoqo/assets/oqoqo-logo.png",
  "plugins/oqoqo/mcp.json",
  "plugins/oqoqo/mcp_config.json",
  "plugins/oqoqo/openai-submission.json",
  "plugins/oqoqo/plugin.json",
  "README.md",
  "scripts/validate-release.mjs",
  ...SKILL_NAMES.flatMap((skillName) =>
    SKILL_ROOTS.map((skillRoot) => `${skillRoot}/${skillName}/SKILL.md`),
  ),
  // The directory's copy has no scripts: the directory refuses one from an
  // organization it has not verified.
  ...SKILL_ROOTS.map(
    (skillRoot) => `${skillRoot}/visualize-results/scripts/check.py`,
  ),
];
const ALLOWED_TOP_LEVEL = new Set([
  ".agents",
  ".claude-plugin",
  ".cursor-plugin",
  ".github",
  "distributions",
  "LICENSE",
  "plugins",
  "README.md",
  "scripts",
  "skills",
]);

export async function validateRelease(rootPath) {
  const root = await realpath(resolve(rootPath));
  assert.ok(
    (await lstat(root)).isDirectory(),
    "Release root must be a directory",
  );

  const topLevel = await readdir(root);
  for (const entry of topLevel) {
    assert.ok(
      ALLOWED_TOP_LEVEL.has(entry),
      `Unexpected top-level release path: ${entry}`,
    );
  }

  const paths = await walk(root);
  for (const path of paths) {
    const stat = await lstat(path);
    assert.equal(
      stat.isSymbolicLink(),
      false,
      `Release contains a symbolic link: ${relative(root, path)}`,
    );
  }
  for (const path of REQUIRED_FILES) {
    assert.ok(
      paths.includes(resolve(root, path)),
      `Release is missing ${path}`,
    );
  }
  const releaseFiles = [];
  // The directory's copy keeps the skills of the version it was made from, so
  // a skill added later doesn't have to be in it.
  const directorySkill = new RegExp(
    `^${CLAUDE_DIRECTORY_ROOT}/skills/[a-z0-9-]+/SKILL\\.md$`,
  );
  for (const path of paths) {
    if (!(await lstat(path)).isFile()) continue;
    const file = relative(root, path);
    if (!directorySkill.test(file)) releaseFiles.push(file);
  }
  assert.deepEqual(
    releaseFiles.sort(),
    [...REQUIRED_FILES].sort(),
    "Release contains an unexpected or missing file",
  );

  await assertOnlyPlugin(root, "plugins");
  await assertOnlyPlugin(root, "distributions/openai/plugins");
  await assertOnlyPlugin(root, "distributions/claude-code/plugins");
  await assertOnlyPlugin(root, "distributions/claude-code/marketplace");

  const portableManifest = await json(
    resolve(root, "plugins/oqoqo/plugin.json"),
  );
  const openAiManifest = await json(
    resolve(
      root,
      "distributions/openai/plugins/oqoqo/.codex-plugin/plugin.json",
    ),
  );
  const antigravityManifest = await json(
    resolve(root, "plugins/oqoqo/.antigravity-plugin/plugin.json"),
  );
  const claudeManifest = await json(
    resolve(root, CLAUDE_MARKETPLACE_ROOT, ".claude-plugin/plugin.json"),
  );
  const directoryManifest = await json(
    resolve(root, CLAUDE_DIRECTORY_ROOT, ".claude-plugin/plugin.json"),
  );
  for (const [label, manifest] of [
    ["portable", portableManifest],
    ["OpenAI", openAiManifest],
    ["Antigravity", antigravityManifest],
    ["Claude", claudeManifest],
    ["Claude directory", directoryManifest],
  ]) {
    assert.equal(manifest.name, PLUGIN_NAME, `${label} manifest name drifted`);
    assert.equal(
      manifest.repository,
      PUBLIC_REPOSITORY,
      `${label} repository drifted`,
    );
    assert.match(
      manifest.version ?? "",
      /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/,
      `${label} version is invalid`,
    );
  }
  assert.equal(
    openAiManifest.version,
    portableManifest.version,
    "OpenAI version drifted",
  );
  assert.equal(
    antigravityManifest.version,
    portableManifest.version,
    "Antigravity version drifted",
  );
  assert.equal(
    claudeManifest.version,
    portableManifest.version,
    "Claude version drifted",
  );
  assert.ok(
    compareVersions(directoryManifest.version, portableManifest.version) <= 0,
    "The Claude directory copy is newer than the release",
  );

  // Every package except OpenAI's sends the plugin version header.
  const headers = {
    "X-Oqoqo-Plugin": `${PLUGIN_NAME}@${MARKETPLACE_NAME}/${portableManifest.version}`,
  };
  await validateMcp(resolve(root, "plugins/oqoqo/mcp.json"), {
    type: "streamable-http",
    url: PRODUCTION_MCP_URL,
    headers,
  });
  // OpenAI documents only these two fields.
  await validateMcp(
    resolve(root, "distributions/openai/plugins/oqoqo/.mcp.json"),
    { type: "http", url: PRODUCTION_MCP_URL },
  );
  // Copilot and Claude Code read .mcp.json, with type "http".
  for (const path of ["plugins/oqoqo", CLAUDE_MARKETPLACE_ROOT]) {
    await validateMcp(resolve(root, path, ".mcp.json"), {
      type: "http",
      url: PRODUCTION_MCP_URL,
      headers,
    });
  }
  // The directory's copy names its own marketplace, or is still the copy
  // published with CLAUDE_SERVER_HEADER_VERSION.
  const directoryHeader = (
    await json(resolve(root, CLAUDE_DIRECTORY_ROOT, ".mcp.json"))
  ).mcpServers?.[PLUGIN_NAME]?.headers?.["X-Oqoqo-Plugin"];
  await validateMcp(resolve(root, CLAUDE_DIRECTORY_ROOT, ".mcp.json"), {
    type: "http",
    url: PRODUCTION_MCP_URL,
    headers: {
      "X-Oqoqo-Plugin":
        CLAUDE_SERVER_HEADER_VERSION &&
        directoryHeader ===
          `${PLUGIN_NAME}@${MARKETPLACE_NAME}/${CLAUDE_SERVER_HEADER_VERSION}`
          ? directoryHeader
          : `${PLUGIN_NAME}@${CLAUDE_DIRECTORY_MARKETPLACE}/${directoryManifest.version}`,
    },
  });

  await validateMcp(resolve(root, "plugins/oqoqo/mcp_config.json"), {
    serverUrl: PRODUCTION_MCP_URL,
    headers,
  });

  await validateOpenAiMarketplace(root);
  await validateClaudeMarketplace(root, portableManifest.version);
  await validatePortableMarketplace(
    root,
    ".cursor-plugin/marketplace.json",
    portableManifest.version,
  );
  await validatePortableMarketplace(
    root,
    ".github/plugin/marketplace.json",
    portableManifest.version,
  );
  await validateSkills(root);

  for (const path of paths) {
    if (!(await lstat(path)).isFile() || !isTextPath(path)) continue;
    if (relative(root, path) === "scripts/validate-release.mjs") continue;
    const contents = await readFile(path, "utf8");
    assert.doesNotMatch(
      contents,
      /oqoqo-staging/i,
      `${relative(root, path)} exposes staging`,
    );
    assert.doesNotMatch(
      contents,
      /staging\.mcp\.oqoqo\.ai/i,
      `${relative(root, path)} exposes the staging endpoint`,
    );
    assert.doesNotMatch(
      contents,
      /Oqoqo-Inc\/oqo-bench/i,
      `${relative(root, path)} exposes the private source repository`,
    );
  }

  console.log(
    `Validated public Oqoqo Plugin release ${portableManifest.version}.`,
  );
}

async function validateOpenAiMarketplace(root) {
  const marketplace = await json(
    resolve(root, ".agents/plugins/marketplace.json"),
  );
  assert.equal(marketplace.name, MARKETPLACE_NAME);
  assert.equal(marketplace.plugins?.length, 1);
  const [plugin] = marketplace.plugins;
  assert.equal(plugin.name, PLUGIN_NAME);
  assert.equal(plugin.source?.source, "local");
  assert.equal(plugin.source?.path, "./distributions/openai/plugins/oqoqo");
  assert.equal(plugin.policy?.installation, "AVAILABLE");
  assert.equal(plugin.policy?.authentication, "ON_USE");
}

async function validateClaudeMarketplace(root, version) {
  const marketplace = await json(
    resolve(root, ".claude-plugin/marketplace.json"),
  );
  assert.equal(marketplace.name, MARKETPLACE_NAME);
  assert.equal(marketplace.plugins?.length, 1);
  const [plugin] = marketplace.plugins;
  assert.equal(plugin.name, PLUGIN_NAME);
  assert.equal(plugin.version, version);
  assert.equal(plugin.source, `./${CLAUDE_MARKETPLACE_ROOT}`);
  assert.equal(plugin.repository, PUBLIC_REPOSITORY);
}

async function validatePortableMarketplace(root, path, version) {
  const marketplace = await json(resolve(root, path));
  assert.equal(marketplace.name, MARKETPLACE_NAME);
  assert.equal(marketplace.plugins?.length, 1);
  const [plugin] = marketplace.plugins;
  assert.equal(plugin.name, PLUGIN_NAME);
  assert.equal(plugin.version, version);
  assert.equal(plugin.source, "./plugins/oqoqo");
}

async function validateMcp(path, expectedServer) {
  const document = await json(path);
  assert.deepEqual(
    Object.keys(document.mcpServers ?? {}),
    [PLUGIN_NAME],
    "Release must contain only the authenticated product MCP server",
  );
  assert.deepEqual(document.mcpServers[PLUGIN_NAME], expectedServer);
}

async function validateSkills(root) {
  for (const skillName of SKILL_NAMES) {
    const contents = await Promise.all(
      SKILL_ROOTS.map((skillRoot) =>
        readFile(resolve(root, skillRoot, skillName, "SKILL.md"), "utf8"),
      ),
    );
    // https://agentskills.io/specification. Only its fields work on every
    // client: claude.ai upload and the Skills API refuse any other key.
    const [, frontmatter, body] =
      /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(contents[0]) ?? [];
    assert.ok(frontmatter, `${skillName} has no frontmatter`);
    const fields = Object.fromEntries(
      frontmatter.split("\n").map((line) => line.split(/: (.*)/s, 2)),
    );
    assert.deepEqual(
      Object.keys(fields).filter((field) => !SKILL_FIELDS.has(field)),
      [],
      `${skillName} has a field outside the specification`,
    );
    assert.equal(fields.name, skillName, `${skillName} names its directory`);
    assert.match(skillName, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    // OpenAI limits `plugin:skill` to 64 characters.
    assert.ok(`${PLUGIN_NAME}:${skillName}`.length <= 64, skillName);
    assert.ok(
      (fields.description?.length ?? 0) <= 1024 &&
        /Use when /.test(fields.description ?? "") &&
        !/[<>]/.test(fields.description),
      `${skillName} description says when to use it, in 1024 characters`,
    );
    assert.ok(body.split("\n").length < 500, `${skillName} body is too long`);
    assert.ok(
      contents.every((content) => content === contents[0]),
      `${skillName} drifted between public packages`,
    );
  }
}

async function assertOnlyPlugin(root, relativePath) {
  assert.deepEqual(
    await readdir(resolve(root, relativePath)),
    [PLUGIN_NAME],
    `${relativePath} must contain only the production plugin`,
  );
}

function isTextPath(path) {
  return (
    [".json", ".md", ".mjs", ".py", ".yml"].some((extension) =>
      path.endsWith(extension),
    ) || basename(path) === "LICENSE"
  );
}

async function walk(root) {
  const paths = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = resolve(root, entry.name);
    paths.push(path);
    if (entry.isDirectory()) paths.push(...(await walk(path)));
  }
  return paths;
}

async function json(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (fileURLToPath(import.meta.url) === invokedPath) {
  await validateRelease(process.argv[2] ?? resolve(dirname(invokedPath), ".."));
}

/** Below, at, or above zero as major.minor.patch `left` is below `right`. */
function compareVersions(left, right) {
  const [a, b] = [left, right].map((version) => version.split(".").map(Number));
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
