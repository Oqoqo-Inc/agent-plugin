---
name: visualize-results
description: Show Oqoqo results as a visual, such as pass rates, runs, treatments (toolsets), frictions, cost, and changes across experiments, or how a product or tool you evaluate in Oqoqo works. Use when a visual of Oqoqo data reveals a pattern, distribution, comparison across groups, or branching process, even without a chart request. Do not use for data that has nothing to do with Oqoqo. Skip single facts, short lists, simple deltas, and text-only replies.
---

# Show the finding

This skill is for Oqoqo results and the products and tools evaluated in
Oqoqo. Leave other data to the host's own tools and skills.

Lead with one sentence that stands alone. Honor the requested format. When a
sentence or small table answers the question, stop there. Otherwise show one
compact visual that makes the important difference easier to see. Never show
the same values as both a table and a chart: choose the one that answers
faster.

Give each line one job. The reply answers the question and names the key
exception. The title names the measure or quantifies the change. The chart
shows the evidence. Remove duplicate summaries, instructions for obvious
controls, and file announcements. Use the reader's terms consistently for
the same groups, units, and actions. Prefer concrete labels and active verbs.
Say what changed and by how much. Distinguish percentage points from percent.
If delivery fails, keep the answer useful in text. Explain what is missing
and the next useful step without guessing the cause.

- "Where did performance change over six releases?" Show the ordered series
  and mark the change. Leave gaps where observations are missing.
- "Did every task improve?" Compare matched rows on a common scale. Keep
  denominators and highlight exceptions.
- "How does the MCP server we evaluate handle retries?" Draw the paths from
  the implementation if branches matter. Include the stopping condition.
- "How many passed?" or "What changed from 70% to 90%?" Answer in text.

Keep the source's metrics and scope. Label sample data, estimates and derived
values. Distinguish missing data from zero. Never invent observations.
When a source link is available, link its name inside the sentence that uses
it. Do not print the URL or give the link its own line.

## Use the host design system

Prefer a small, self-contained HTML document for a visual. Preserve requested
formats and existing images. Use the host's defaults for ordinary markup.
Do not style the page, set fonts, fix widths, add a theme or card, or repeat
the viewer's actions. Use the available width and let long labels wrap.
Give every `svg` a `viewBox` so it can fit a phone. Name the file in the
reader's words, such as `pass-rate-by-agent.html`: the viewer shows the name
as the title, so do not repeat it in the `h1`.

1. Use a short, sentence-case `h1` inside `header`.
   Group it with a `small` line for scope or sample size in one `div`.
   Show the overview first. Omit repeated conclusions below the chart.
2. Offer detail only when useful. For switching views put a labeled
   `div role="group"` next to the title inside `header`. Use short
   `button aria-pressed="true"` and `button aria-pressed="false"` controls.
   Update the pressed state and toggle panels with `hidden`. Avoid radio
   forms and redundant labels. Use `details` with `summary` for disclosure.
3. Prefer a native `table` for aligned comparisons. Use one row per item.
   Keep labels, bars, primary values and counts in separate columns. Use
   labeled `progress` on a common zero-based scale for bars. Let the labels
   and units speak for themselves. For a row with no data, leave the bar cell
   empty and say why in the value cell ("Not graded"), never an empty bar,
   which reads as zero. Skip redundant column headings. Example
   row (replace all data, use `color:var(--chart-3, GrayText)` on reference
   bars to distinguish them):

```html
<tr><th scope="row">Series</th>
<td><progress aria-label="Series" value="6" max="8"></progress></td>
<td><strong>75%</strong></td><td><small>6 of 8</small></td></tr>
```

For a different visual use only the custom layout or inline SVG it needs.
Use `currentColor` for text, `var(--chart-1, Highlight)` for emphasis,
`var(--chart-3, GrayText)` for context, and multiples of
`var(--spacing, .25rem)` for gaps. Keep labels near values, with more space
between groups. Pair status colors with words. Skip decorative motion.

Use JavaScript only for useful interactions. Keep the initial view meaningful
without scripts. Preserve keyboard focus. Escape untrusted text. Avoid remote
assets, navigation, form submission, storage, and parent access.

Check values against the source. Check narrow layouts, contrast, long labels
and important interactions when previewing is available. If Python 3 is
available, run `python3 scripts/check.py FILE` from this skill's directory
on HTML or SVG. It checks structure and common external dependencies.
Otherwise, read the file once more before delivery: every image, font, and
style is embedded, scripts attach events with `addEventListener`, nothing uses
an `iframe`, `object`, `embed`, or `base`, and a standalone SVG has the SVG
namespace, a `viewBox`, and no script.
Use the host's file delivery mechanism once. If unavailable, give the finding
and a concise text comparison without local paths.
