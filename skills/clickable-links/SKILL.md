---
name: clickable-links
description: Give every clear reference to an external resource as a clickable link, not just its name. Use whenever an answer cites research, community references, external repositories, videos, articles, docs pages, packages or tools the user may want to open.
---

# Clickable links

When an answer refers to something that lives at a URL, the user gets the URL as a clickable link, not just the name.

## What counts as a clear reference

- Repositories (GitHub, GitLab, Codeberg...).
- Documentation pages, guides, API references, changelogs, RFCs, specs.
- Videos (YouTube, conference talks), podcasts.
- Articles, blog posts, papers, forum or Reddit threads, Stack Overflow answers, issues and pull requests.
- Packages on registries (npm, PyPI, crates.io, Homebrew, Docker Hub).
- Products, tools and services the answer recommends or compares.

## Rules

1. **Format** each link as Markdown: `[name](https://full-url)`. Use the full URL with `https://`, never a bare domain or a relative path.
2. **Use the most specific URL** that holds the cited content: the docs page or section anchor, the issue, the video timestamp, not the site's home page.
3. **Only real URLs.** Use a URL only if it came from a search, a fetch, a tool result, or a file in the conversation, or if it is a stable canonical URL you are sure of (for example `https://github.com/<owner>/<repo>` for a known repo). Never invent a path, slug, video id or anchor.
4. **When unsure, check or say so.** If a web search or fetch tool is available, use it to find the URL. If not, give the name and state that no link was verified, rather than guess.
5. **Research answers end with a sources list**: one line per source, `- [title](url) - what it backs up`. Inline links in the body still apply.
6. **Link the first mention.** Link a resource the first time it appears in an answer; later mentions may use the name alone.
7. **Local things are not URLs.** Files in the workspace use the `path:line` form, not links.
