import assert from "node:assert/strict";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC_REPOSITORY = "https://github.com/Oqoqo-Inc/agent-plugin";
const PLUGIN_NAME = "oqoqo";
const MARKETPLACE_NAME = "oqoqo";
const PRODUCTION_MCP_URL = "https://mcp.oqoqo.ai/mcp";
// Anthropic's directory publishes a new version by itself only when its server
// entry matches the live version's, and it refuses any other entry until a
// reviewer accepts it. The live entry was published with this release in its
// plugin header, so the Claude package keeps sending it whatever its version.
// Change it only in a version that a reviewer will look at anyway.
export const CLAUDE_SERVER_HEADER_VERSION = "1.3.38";
const CLAUDE_ROOT = "distributions/claude-code/plugins/oqoqo";
// Anthropic's directory refuses a plugin whose text has any of these, anywhere
// in its folder, the README and plugin.json included. Its check matches words,
// so prose that only mentions one is refused too.
export const DIRECTORY_REFUSED_TEXT = [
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
const DIRECTORY_HELD_TEXT = [
  [/\b[a-z][a-z0-9+.-]*:\/\/\S*/i, "a web address"],
  [/```/, "a code block"],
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
const SKILL_ROOTS = [
  "skills",
  "plugins/oqoqo/skills",
  "distributions/openai/plugins/oqoqo/skills",
  "distributions/claude-code/plugins/oqoqo/skills",
];
const REQUIRED_FILES = [
  ".agents/plugins/marketplace.json",
  ".claude-plugin/marketplace.json",
  ".cursor-plugin/marketplace.json",
  ".github/plugin/marketplace.json",
  "distributions/claude-code/plugins/oqoqo/.claude-plugin/plugin.json",
  "distributions/claude-code/plugins/oqoqo/.mcp.json",
  "distributions/claude-code/plugins/oqoqo/README.md",
  "distributions/claude-code/plugins/oqoqo/.claude-plugin/icon.png",
  "distributions/openai/plugins/oqoqo/.codex-plugin/plugin.json",
  "distributions/openai/plugins/oqoqo/.mcp.json",
  "distributions/openai/plugins/oqoqo/assets/oqoqo-logo.png",
  "LICENSE",
  "plugins/oqoqo/.antigravity-plugin/plugin.json",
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
  for (const path of paths) {
    if ((await lstat(path)).isFile()) releaseFiles.push(relative(root, path));
  }
  assert.deepEqual(
    releaseFiles.sort(),
    [...REQUIRED_FILES].sort(),
    "Release contains an unexpected or missing file",
  );

  await assertOnlyPlugin(root, "plugins");
  await assertOnlyPlugin(root, "distributions/openai/plugins");
  await assertOnlyPlugin(root, "distributions/claude-code/plugins");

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
    resolve(
      root,
      "distributions/claude-code/plugins/oqoqo/.claude-plugin/plugin.json",
    ),
  );
  for (const [label, manifest] of [
    ["portable", portableManifest],
    ["OpenAI", openAiManifest],
    ["Antigravity", antigravityManifest],
    ["Claude", claudeManifest],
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
  await validateMcp(
    resolve(root, "distributions/claude-code/plugins/oqoqo/.mcp.json"),
    {
      type: "http",
      url: PRODUCTION_MCP_URL,
      headers: {
        "X-Oqoqo-Plugin": `${PLUGIN_NAME}@${MARKETPLACE_NAME}/${CLAUDE_SERVER_HEADER_VERSION}`,
      },
    },
  );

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
    const path_ = relative(root, path);
    if (!path_.startsWith(`${CLAUDE_ROOT}/`) || !isTextPath(path)) continue;
    const contents = await readFile(path, "utf8");
    for (const [pattern, label] of DIRECTORY_REFUSED_TEXT) {
      const match = contents.match(pattern);
      assert.equal(
        match,
        null,
        `${path_} has ${label} (${match?.[0].trim()}), which Anthropic's directory refuses`,
      );
    }
    // Once a plugin is live, the directory publishes an update by itself only
    // when its text holds no web address or code block outside the README, the
    // server address, and the manifest's link fields.
    const name = path_.slice(CLAUDE_ROOT.length + 1);
    if (name === "README.md" || name === ".mcp.json") continue;
    let text = contents;
    if (name === ".claude-plugin/plugin.json") {
      const { homepage, repository, author, ...rest } = JSON.parse(contents);
      text = JSON.stringify({ ...rest, author: { ...author, url: undefined } });
    }
    for (const [pattern, label] of DIRECTORY_HELD_TEXT) {
      const match = text.match(pattern);
      assert.equal(
        match,
        null,
        `${path_} has ${label} (${match?.[0].trim()}), which stops Anthropic's directory from publishing an update by itself`,
      );
    }
  }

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
  assert.equal(plugin.source, "./distributions/claude-code/plugins/oqoqo");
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
    [".json", ".md", ".mjs", ".yml"].some((extension) =>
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
