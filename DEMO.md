# Design token contrast diff

1 new failure(s) across 1 configured pair(s).

| Foreground × background | Before | After | Minimum | Result |
| --- | ---: | ---: | ---: | --- |
| <code>color.text.helper</code> × <code>color.surface</code> | 5.74 | 2.85 | 4.5 | New failure |

[Find a passing text color](https://www.ixam.net/en/tools/color-contrast-checker/?utm_source=github&utm_medium=referral&utm_campaign=token_contrast_diff&utm_content=demo)

Use background `#fff` and text `#0006` to reproduce the failing **2.85:1**. Change the text to `#0009` for **5.74:1**, which passes the **4.5:1** minimum for normal text.

Contrasts use the unrounded ratios. This is a check of declared token pairs, not an accessibility audit of the rendered UI.

[WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [iXam color vision simulator](https://www.ixam.net/en/tools/color-vision-simulator/?utm_source=github&utm_medium=referral&utm_campaign=token_contrast_diff)
