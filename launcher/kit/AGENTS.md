# Authoring Visor instruments

1. Write down the question the widget answers, its unit, time range and the source of each value. Represent missing data explicitly in the host. Never replace a missing observation with zero.
2. Start from [example.json](example.json). Choose one of the four kinds in [README.md](README.md). Order trend samples chronologically and align every label and lower bound to the same observation. Use synthetic data for shared examples.
3. Generate to a new file using the README command. Inspect at 320 and 960 CSS pixels. Check long labels, zero, extreme values and reduced motion. Verify each visual against the expandable numeric list. Include category labels so the meaning survives without color.
4. To change the appearance, edit [tokens.css](tokens.css) for shared colors or the STYLE section of [scaffold.py](scaffold.py) for presentation. Use the existing [instrumentChart](../instruments.js) renderer. Keep keys, URLs, custom HTML and executable logic out of JSON. Preserve validation, inert data embedding and the offline content policy.
5. For a new instrument update the shared renderer, validate(), example, documentation and tests in the same change. Rebuild the preview and test it separately from the launcher. Run the repository checks in [the contributor guide](../../AGENTS.md). Keep generated pages out of Git unless explicitly requested.
