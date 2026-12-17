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
| `visualize-results`      | Show a pattern or comparison as a visual.                    |

## Before you start

You need an Oqoqo account. You sign in to it in your browser when you first connect. Agents run on your own model provider keys or subscriptions, which you add in the Oqoqo dashboard. Never paste a key into a conversation.

Launching an experiment uses runs from your organization's balance. Your assistant works with your Oqoqo permissions, so turn on tool approval if you want to review each change first.

## Your data

The plugin connects only to `https://mcp.oqoqo.ai/mcp`, and its skills read the public documentation at [docs.oqoqo.ai](https://docs.oqoqo.ai). Your assistant sends Oqoqo the inputs of the tools it calls, such as the tasks and files you ask it to create. The connection also includes the plugin's version, so that Oqoqo can tell you when to update.

[Documentation](https://docs.oqoqo.ai/operate/plugin) · [Privacy policy](https://oqoqo.ai/privacy) · [Terms](https://oqoqo.ai/terms)
