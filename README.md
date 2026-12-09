# Design Token Contrast Diff

A GitHub Action and Node.js CLI for finding text-contrast regressions in design token changes, before building a website or opening Storybook. There are no external dependencies and no network calls. It checks the foreground and background pairs you list, compares the two snapshots and writes a job summary. It does not post comments or change any files in your project.

## Try the example

Use Node.js 24 from this directory:

```sh
node --test
node index.mjs examples/before.json examples/after.json examples/checks.json
```

The example changes black helper text from 60% to 40% opacity on white: **5.74 → 2.85**, a new failure below the normal-text minimum of **4.5**. See [the actual report](DEMO.md). In GitHub, the demo workflow runs manually and shows the same report.

## Use in a pull request

Use a read-only `pull_request` workflow to make the base and proposed token files available in the workspace. For example, check out the base and head commits to separate directories with `persist-credentials: false`, or retrieve both from Git without executing either revision. Pass the two paths to this action. Keep your list of checks from a trusted baseline if the action is required to pass. Use a reviewed, pinned action revision in your workflow; do not execute changed action code from an untrusted pull request.

Action inputs:
- `before`, `after`: relative paths to the two DTCG token JSON files.
- `checks`: a JSON file like [the example](examples/checks.json) with `foreground` and `background` token paths, optionally `canvas` and `minimum`.
- `fail-on`: `none` (default: report only) or `regressions` (fail if a previously passing pair breaks). Invalid or unsupported inputs always fail. Existing failures remain visible but do not block in regression-only mode.

The minimum defaults to 4.5. Use 3 only when your text qualifies as large under WCAG AA, or 7 when you want normal-text AAA. Decisions use unrounded ratios.

## Supported scope

Supports DTCG sRGB tokens, group type inheritance, group root tokens, and whole-token aliases such as `{color.text.muted}`. Numeric color components and alpha must be between zero and one. For a translucent background, supply an opaque canvas token in that check. It rejects missing pairs, cyclic aliases, non-sRGB spaces, JSON pointer/property-level aliases, and group inheritance via `$extends` when they are needed; it is not a general DTCG validator. It checks explicit token pairs, not actual component backgrounds, gradients, photos, font size, or overall site conformance.

This repository is a separate package; it does not contain the iXam website source. No credentials, external services, recurring jobs, or telemetry.

References: [Design Tokens color format](https://www.w3.org/community/reports/design-tokens/CG-FINAL-color-20251028/) · [WCAG contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [iXam color vision simulator](https://www.ixam.net/en/tools/color-vision-simulator/)
