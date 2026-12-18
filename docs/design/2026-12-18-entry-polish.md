# Entry screen polish — design audit, 2026-12-18

Request (Victor, 13:41): "deixa mais elegante" — make the entry screen more elegant without
changing what it does. Live screen at `5b78a4a`, reviewed with the `auditoria-design` critique
(surface mode: **operate** — a form with one job) and the `soft-skill` finishing rules, against the
approved reference in `design/b-blue/`.

## Before

Screenshots of the live page (headless Chromium, reduced motion) at 1440×900, 820×1180, 1180×820,
393×852 and 852×393, kept outside git in `/private/tmp/claude-501/raio-x-polish/before-*.png`.

Where the "Ver meu raio-x" button ends, against the height of the screen:

| Viewport | Button bottom | Fold | In the first screen? |
|---|---|---|---|
| 1440×900 | 1090 | 900 | no |
| 820×1180 | 960 | 1180 | yes |
| 1180×820 | 1063 | 820 | no |
| 393×852 | 1074 | 852 | no |
| 852×393 | 965 | 393 | no |

## Findings

P1 = important, P2 = improvement, P3 = detail. All are visual; none changes behavior or copy.

1. **H1 too large and too heavy (P1).** `App.tsx`: 56 px, weight 600, capped at 13ch, so it wraps
   to 3 lines in a ~610 px column and is the heaviest thing on screen. Fix: smaller fluid size
   (about 44 px at 1440), weight 500, wider measure so it sets in 2 lines; hierarchy by size and
   colour, not by black weight.
2. **Highlighter reads as a pale selection bar (P2).** `.mark-headline`: a 24 % alpha blue band from
   50 % to 80 % of the line, starting a few px left of the "r". On a large glyph the translucent
   band looks washed out and "behind glass". Fix: an opaque light-blue band placed lower (like a
   marker stroke), with a small inline padding so it overhangs both ends evenly.
3. **Two solid black buttons compete with the primary action (P1).** "Escolher arquivo" (`solid`)
   and the selected "BR Brasil" chip are filled ink, louder than the blue CTA. Fix: one accent only
   (the blue CTA); the file button becomes a quiet outlined pill; the format choice becomes a light
   selected state (paper, ink ring) instead of a black fill.
4. **Ruled, boxy form (P2).** Four hairlines (`stepClass` border-b + form border-t) plus a dashed
   drop zone, a bordered textarea and a bordered key field. Fix: drop the dividers and group by
   spacing; the drop zone gets a soft solid tile with a small upload glyph instead of a dashed
   border.
5. **Primary button below the fold on 4 of 5 sizes (P1).** See the table. Fix: smaller H1 (2
   lines), tighter hero top padding, shorter drop zone and textarea, less dead space between
   steps — without hiding anything.
6. **Weak primary button (P3).** Flat blue pill. Fix: subtle coloured depth shadow and a hover
   that lifts it; keeps its 54 px height.
7. **Scan line crosses the example text (P2).** `ResumePreview`: the absolute sweep line paints
   above the in-flow text, so it cuts through words as it passes. Fix: text paints above the line;
   the line fades at both ends and is softer.
8. **Legend floats outside the example card (P2).** Fix: it moves into the card as a footer under
   a single inner hairline, so the card reads as one object.
9. **No rhythm between subtitle and form (P2).** H1→subtitle ~35 px, subtitle→form ~50 px, then
   every step the same ~35 px. Fix: a clear rhythm — tight inside a group (label → field), wider
   between groups, widest between intro and form.
10. **Three radius languages (P3).** Card 14 px, fields 14 px, pills full, drop zone 14 px with a
    dashed edge. Fix: keep pills for buttons and chips, one radius token for fields and tiles, a
    slightly larger one for the example card.
11. **"opcional" detached at the far right of "Melhorar com IA" (P3).** Fix: it sits right after
    the label as a small muted tag.
12. **Feature list hairline (P3).** Kept: it is the one divider that separates the hero from the
    promise. Spacing above it is evened out.

## Kept on purpose

- The blue, the highlighter idea and the example card (brief).
- All copy, privacy lines, CSP, component names, props and file layout (phase 2 is editing the
  drop-zone logic in parallel).
- 48 px touch targets on phones and tablets (`ui-ux` gate), 16 px text in fields (iOS zoom).
- `soft-skill` items that do not fit an "operate" screen or the brief were not applied: double-bezel
  shells, eyebrow tags, scroll-reveal animations, glass navbar. The sweep stays the one authored motion.

## After

Filled in with the polish commits: see the PR description and `compare.html`.
