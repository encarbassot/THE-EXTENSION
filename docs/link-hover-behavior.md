# Link Hover Card — Interaction Rules

Governs `LinkEnhancer.ts`. All timings are in milliseconds.

---

## Card lifecycle

| Step | Condition | Behavior |
|------|-----------|----------|
| Open | Mouse enters `<a>` | Start 250ms show timer |
| Open (penalized) | Same `<a>` after quick bounce | Start 1000ms show timer + progress bar |
| Open abort | Mouse leaves `<a>` before show timer fires | Cancel show timer |
| Hide from anchor leave | Mouse leaves `<a>` after card visible | Hide after 200ms |
| Hide from card leave | Mouse leaves card area | Hide after 150ms (or longer — see below) |
| Hide on scroll | Page scrolls | Hide immediately |
| Snooze | User clicks close button | Suppress that href for 5 min |

---

## First-enter grace (300ms)

When the mouse enters the card for the **first time** after it appears:
- Card must stay visible for **at least 300ms** from that first entry.
- If mouse exits before 300ms have elapsed, hide delay is extended to cover the remainder.
- Resets each time the card is freshly shown.

---

## Engagement mode (5s)

If the mouse stays inside the card for **≥ 5 seconds**:
- User is considered "interested".
- Hide delay on card leave increases from **150ms → 1000ms**.
- If mouse re-enters card within that 1000ms window, hide is cancelled and engagement continues.
- Engagement resets when the card fully hides.

---

## Quick-bounce penalty

**Trigger:** Mouse enters an `<a>`, then leaves in **< 500ms** without the card ever showing.

**Penalty behavior:**
- That href is marked penalized (TTL: 8s of not hovering, then auto-clears).
- Next hover of the same href requires the mouse to stay for **1000ms** (instead of 250ms).
- A purple progress bar animates under the link for those 1000ms.
- If mouse leaves before 1000ms: progress bar disappears, penalty remains.
- If mouse stays for 1000ms: card opens normally, penalty cleared.

---

## Wiki / enrichment card placement

The wiki card (Wikipedia preview, or any adapter-injected content) is a **separate card** positioned adjacent to the main card.

**Exclusion zones:** The card must not overlap:
1. The hovered `<a>` element's bounding rect.
2. The main link card.

**Placement priority:**
1. Right of main card
2. Left of main card
3. Above main card
4. Below main card

If all positions collide, fall back to right-of-main and push vertically past the anchor's bottom edge.

---

## Card interaction scope

Both the main card and the wiki card share the same enter/leave handlers.
- Hovering either card cancels any pending hide.
- Leaving one card but entering the other does **not** trigger a hide.

---

## Constants (defined in `LinkEnhancer.ts`)

| Name | Value | Meaning |
|------|-------|---------|
| `BOUNCE_MS` | 500 | Quick-bounce threshold |
| `PENALTY_DELAY_MS` | 1000 | Required hover during penalty |
| `PENALTY_TTL_MS` | 8000 | Penalty auto-expire |
| `ENGAGED_MS` | 5000 | Time in card to become engaged |
| `ENGAGED_HIDE_MS` | 1000 | Hide delay when engaged |
| `CARD_GAP` | 10 | Gap between main card and wiki card |
| First-enter grace | 300 | Min visible time after first card enter |
