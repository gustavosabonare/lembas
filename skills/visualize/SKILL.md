---
name: visualize
description: Build a quick, cheap, throwaway HTML page that shows the general shape of an idea (a new feature, a UI prototype, a flow, an architecture or data model, options side by side) and open it in the browser. Use only when the user asks to visualize, sketch, mock up or "see" something.
disable-model-invocation: true
---

# Visualize

The user wants to **see** an idea, not read about it. Build one temporary HTML file that shows the general shape of the idea, open it in their browser, and iterate on it with them. It is a rough sketch to think with, not production code and not a precise spec.

## Keep it cheap

Spend as few tokens as possible. Approximate is fine: the goal is the overall idea, not accuracy or polish.

- **Use a mid-cost model.** If you can hand work to a subagent or another model, delegate the HTML build to a mid-tier one (not the most expensive, not the weakest), with a short brief: what to show, the form, the few real names/colors it needs, the output path. If you can't delegate, do it yourself under the same limits.
- **Read little.** Only the files needed to get names, data shapes or colors right; skim, don't explore the codebase.
- **Write little.** Short HTML, minimal CSS, no JavaScript unless an interaction is the point. A small number of screens/boxes that convey the idea beats a complete one.
- **One pass.** Don't screenshot, re-read or self-review the page; open it and let the user react.
- **Short replies.** Don't paste the HTML into the chat or explain it at length.

## Process

### 1. Understand what to show

- Work out the idea from the conversation, reading the project only as much as "Keep it cheap" allows.
- Pick the form that explains it best:
  - **UI prototype**: the screen(s) roughly as they would look, with plausible fake data.
  - **Feature flow**: the steps or states a user goes through, as a step strip or a few screens.
  - **Architecture / data flow**: boxes and arrows (inline SVG or CSS grid), with short labels.
  - **Data model**: entities, fields and relations.
  - **Options**: two or three variants side by side, each with a one-line trade-off.
- Don't ask questions unless the idea is too ambiguous to sketch at all. A wrong sketch the user can react to beats a question.

### 2. Build the page

- **One self-contained `.html` file**: inline `<style>` (and `<script>` only if needed), inline SVG for diagrams. No build step, no frameworks, no CDN or network requests.
- **Show, don't tell**: a title, a one-line summary, and a few short annotations on the parts that matter. Everything else is visual.
- **Plausible content**: realistic names and numbers, never "Lorem ipsum" or "Item 1".
- **Simple, clean look**: system font, decent spacing, the project's main colors if known. No pixel-perfecting.

### 3. Save and open it

- Save it **outside the project**, in a temp folder: the agent's scratch/temp directory if it has one, otherwise `${TMPDIR:-/tmp}/visualize/`. Name it after the idea in kebab-case, for example `checkout-redesign.html`. Never write it into the repo unless the user asks.
- Open it with the helper next to this file:

  ```sh
  bash <this skill's directory>/open.sh <file.html>
  ```

  It handles WSL (Windows browser), macOS and Linux. If it fails, give the user the `file://` path.
- Reply with the full path of the file and one or two lines on what it shows.

### 4. Iterate

- On feedback, **edit only the parts that change** in the same file (don't regenerate it) and run `open.sh` again.
- When the user is happy, the sketch has done its job. If they want it built for real, that is a separate task in the project's own stack.
