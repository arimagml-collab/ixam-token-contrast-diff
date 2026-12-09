# Design token contrast diff

1 new failure(s) across 1 configured pair(s).

| Foreground × background | Before | After | Minimum | Result |
| --- | ---: | ---: | ---: | --- |
| <code>color.text.helper</code> × <code>color.surface</code> | 5.74 | 2.85 | 4.5 | New failure |

Contrasts use the unrounded ratios. This is a check of declared token pairs, not an accessibility audit of the rendered UI.

[WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [iXam color vision simulator](https://www.ixam.net/en/tools/color-vision-simulator/?utm_source=github&utm_medium=referral&utm_campaign=token_contrast_diff)
