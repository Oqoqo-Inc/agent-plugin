# Oqoqo

Find out how well AI agents do real work with your product, and which tools help them. This plugin connects your AI assistant to [Oqoqo](https://oqoqo.ai), so you can plan experiments, launch them, and understand the results in a conversation.

## What you can ask for

- "Read our docs and propose an eval set for our product. Show me the tasks and rubrics before you create anything."
- "In the Checkout project, compare our discount skill with Raw Agent. Tell me how many runs it uses before you launch."
- "Why did the failed runs in my latest experiment fail? Cite the steps that show it."

## What is included

The plugin contains the Oqoqo MCP server connection and five skills:

| Skill                    | What it helps with                                           |
| ------------------------ | ------------------------------------------------------------ |
| `product-eval-authoring` | Build a complete eval set from your product's documentation. |
| `product-eval-tasks`     | Write tasks and fair rubrics.                                |
| `product-eval-setup`     | Prepare machines, files, and treatments.                     |
| `product-eval-results`   | Launch an experiment, follow it, and explain its results.    |
| `visualize-results`      | Show Oqoqo results as a visual.                              |

## Before you start

You need an Oqoqo account. You sign in to it in your browser when you first connect. Agents run on your own model provider keys or subscriptions, which you add in the Oqoqo dashboard. Never paste a key into a conversation.

### What the plugin can do in your name

Your assistant works with your Oqoqo permissions. Besides reading results, it can:

- **Spend runs:** launch, re-run, or schedule experiments, add GitHub triggers, and test custom agents. Each uses runs from your organization's balance. It cannot buy runs or change your plan.
- **Publish:** create, update, or remove a public link to an experiment's results.
- **Send:** post a test message to a Slack channel, and choose where results post in Slack.
- **Change access:** connect or disconnect GitHub accounts and Slack workspaces, change agent and model settings, and disconnect model provider connections.
- **Cancel and delete:** cancel experiments, and permanently delete projects, experiments with their runs, tasks, tools, schedules, triggers, and saved browsers.

Turn on tool approval in your assistant to review each action before it runs.

## Your data

The plugin connects to one server, `https://mcp.oqoqo.ai/mcp`. Your assistant sends Oqoqo the inputs of the tools it calls, such as the tasks you ask it to create. The connection also names the plugin and its version, so that Oqoqo can tell you when to update. The Codex package sends neither, because Codex updates the plugin itself.

Some skills also ask your assistant to use these addresses:

- **[docs.oqoqo.ai](https://docs.oqoqo.ai):** Oqoqo's public documentation.
- **Your product's own domain:** public files such as `llms.txt`, to find out which tools your product has.
- **[integrations.sh](https://integrations.sh):** a public catalog of product integrations, when your product's own domain lists none. When neither has them, your assistant searches your product's docs.
- **A short-lived upload link from Oqoqo:** only when you ask it to upload a file, skill, or package. It sends the file there from your computer, or gives you a page to upload it yourself.

The package holds one script, `visualize-results/scripts/check.py`. Your assistant runs it on your computer, only on a chart file it made, to check that the file is self-contained. It never runs the file.

[Documentation](https://docs.oqoqo.ai/operate/plugin) · [Privacy policy](https://oqoqo.ai/privacy) · [Terms](https://oqoqo.ai/terms)
