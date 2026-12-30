# CHAD design rules

Read this before any UI work. The tokens live in `src/app/globals.css`; this file says how to use them.

## Concept: Grip

A calm, focused gym buddy that helps me hold on to my habits. Kabi - Gym Bro is inspiration for the concept only: friendly mascot, fast logging, number wheels, no clutter. Never copy its name, bull, icon, artwork or screens.

## Principles

1. **Clarity.** One main purpose and one main action per screen. The most important number is the largest.
2. **Deference.** My data comes first. No competing decoration.
3. **Depth.** Layers, sheets and motion show where things came from.
4. **Consistency.** The same action looks and behaves the same everywhere.
5. **Direct manipulation.** Instant feedback, and undo instead of confirmation pop-ups where safe.

From Apple's current Human Interface Guidelines:

- The tab bar only navigates. The add button sits beside it, not inside it.
- One sheet at a time. A sheet that leads to another closes first.
- Frequent actions get almost no animation.
- Long tasks (a live workout) are full screen, not a sheet.

## Signature elements

**Grip Bar.** 28px bar on the left edge of Today, with a ridged outer edge. Two labeled segments, meals above training, each filling upward.

- Meals fills by breakfast, lunch and dinner logged, never by calories. Snacks don't count. "Done for today" fills it too, so skipping a meal is not penalized.
- Training fills by sets done in today's workout.
- Labels are readable on both the filled and unfilled part.

**Ridges.** The grip texture is the app's one ornament: Grip Bar, wheel edges, set pads and the rest ring. Use it nowhere else.

**Tuko.** Original gecko: rounded body, large eyes, wide toe pads, slate-teal skin, orange spots. One layered SVG animated with CSS. Poses: idle, clinging, flexing, resting, celebrating, sleeping.

- Holds on to real edges: the Grip Bar, the rest timer, the summary card. Hands go in front of the edge. When not holding on, it stands beside the edge, not over it. Reserve space for it, so it never covers content.
- Never on the set entry screen. Never comments on food, weight or missed days.
- Decorative for screen readers. Can be switched off, and layouts must close up without it.

**Grip wheels.** Large vertical wheels for weight and reps. The ridged edge moves with the numbers. Tapping the number opens number entry. Plus and minus sit below.

**Toe-pad set markers.** A rounded pad with the set number. Upcoming: thin outline. Current: thick outline. Done: filled, with ridges.

## Color

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| bg | #0D1416 | #F3F6F5 | Page |
| surface | #172124 | #FFFFFF | Sheets, wheels |
| raised | #213034 | #E6ECEA | Secondary buttons, empty tracks |
| ink | #F2F6F5 | #101A1C | Text |
| muted | #A3B3B3 | #4F5E60 | Secondary text |
| brand | #FF8552 | #A83E12 | Protein, Grip Bar, rest ring |
| carbs | #F2C14E | #7A5600 | Carbs |
| fat | #7DB7E8 | #1F639B | Fat |
| success | #6FCF97 | #1E6E43 | Done |
| on-fill | #0D1416 | #FFFFFF | Text on any of the four accents |
| action / on-action | #FF8552 / #0D1416 | the same | Main button only |

- Use orange sparingly: at most one main button per screen, plus the elements in the table. Rest has none, because the ring is already orange and resting is the point.
- Surface and raised differ by only 1.2:1, so never rely on that difference alone. Add a separator, label or shape.
- `action` orange is too faint against light backgrounds (2.2:1) to carry meaning alone. It always holds a dark label.
- Every color meaning also has a label, number or shape. Going over a target is neutral, never red.
- Text contrast is at least 4.5:1.

## Type

`system-ui` for text, `ui-rounded` falling back to `system-ui` for large numbers. Never bundle Apple's fonts. Tabular figures for changing numbers.

Hero 56, title 34, section 22, body 17, caption 13. Nothing else. All in rem, where 1rem is 17px, so the iPhone's Text Size setting scales the app. Numbers in tight spaces shrink to fit rather than clip.

## Layout

- Design at 390px wide first. 4px grid, 20px side margins.
- Today has one raised layer, holding meals and training. It runs off the right edge and the bottom. Never add a second panel or cards inside it.
- Group with space and thin separators. No stacks of identical cards, decorative gradients, glows or emoji icons.
- Touch targets at least 44x44px. Respect safe areas. Every gesture has a visible button.
- Translucent material only on the tab bar, add button and sheet headers, with a solid fallback.
- Icons: Lucide, outline.

## Motion

- 200ms for controls, 350ms for sheets, on the spring curve. Always interruptible.
- Celebrate only finished workouts and personal records, for under 2 seconds.
- With reduced motion, nothing slides, bounces or loops.

## Words

Plain, short, sentence case. Numbers before adjectives. No guilt, no hype.

## States and access

- Every screen has loading, empty and error states.
- Number fields open a number keypad. All controls have labels. Focus is visible.

## Review checklist

Screenshots at 390px in dark and light, then check: one main action, largest number is the right one, nothing clipped or covered, 44px targets, orange used sparingly, Tuko absent from set entry, larger text still fits.
