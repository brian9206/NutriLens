# UI taste

- In dense list rows (diary cards, ledger, scan queue), prefer compact, single-glyph score chips (rounded rectangle showing just the grade letter) placed to the left of the primary metric (e.g. kcal); reserve full visual ribbons/bars for detail pages. Confidence: 0.65
- Repeated UI elements (e.g. score badge + kcal) must sit in the same aligned position in every list view for consistency; prefer a slightly larger badge with less rounding (sharper corners) over tight, pill-like chips. Confidence: 0.65
- "Aligned" in lists means the badge and metric columns must not shift horizontally from row to row as values change (e.g. "0" vs "420"); use fixed-width slots for the grade chip and the number column, and factor the repeated pair into one shared component instead of duplicating markup per list. Confidence: 0.6
