# Oqoqo Agent Plugin

Official production plugin packages for Oqoqo.

> This repository is generated from a validated Oqoqo production release. Do not edit generated files here.

## Codex and ChatGPT

```bash
codex plugin marketplace add Oqoqo-Inc/agent-plugin \
  --sparse .agents/plugins \
  --sparse distributions/openai
codex plugin add oqoqo@oqoqo
```

## Claude Code

```bash
claude plugin marketplace add Oqoqo-Inc/agent-plugin \
  --scope user \
  --sparse .claude-plugin distributions/claude-code
claude plugin install oqoqo@oqoqo --scope user
```

## Grok Build (formerly Cursor)

```bash
grok plugin marketplace add Oqoqo-Inc/agent-plugin
grok plugin install oqoqo@agent-plugin --trust
```

Then start `grok`, open `/mcps`, select `oqoqo`, and press `i` to sign in.

## GitHub Copilot CLI

```bash
copilot plugin marketplace add Oqoqo-Inc/agent-plugin
copilot plugin install oqoqo@oqoqo
```

## Agent skills

Install all Oqoqo eval skills with the Skills CLI:

```bash
npx skills add Oqoqo-Inc/agent-plugin --skill '*'
```

The plugin connects only to the authenticated production Oqoqo MCP endpoint. Skills use the public documentation index at https://docs.oqoqo.ai/llms.txt; no documentation MCP is bundled. OAuth and authorization remain at the MCP server boundary. The repository contains no credentials.
