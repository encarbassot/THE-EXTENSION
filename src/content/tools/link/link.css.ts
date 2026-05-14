export const CARD_ID      = 'ygg-link-card'
export const WIKI_CARD_ID = 'ygg-wiki-card'
export const STYLE_ID     = 'ygg-link-card-style'

export const CARD_W      = 360
export const WIKI_W      = 300
export const COLLAPSED_H = 72
export const EXPANDED_H  = 203
export const CARD_GAP    = 10
export const MANA_MS     = 1000

export type OpenMode = 'tab' | 'current' | 'window'

export const OPEN_MODE_LABELS: Record<OpenMode, string> = {
  tab:     'Open in new tab',
  current: 'Open in this tab',
  window:  'Open in new window',
}

export const STYLES = `
/* ── Main link card ───────────────────────────────────────────────────────── */
#${CARD_ID} {
  position: fixed;
  z-index: 2147483645;
  background: #111;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  width: ${CARD_W}px;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 12px;
  color: #e0e0e0;
  box-shadow: 0 4px 24px rgba(0,0,0,0.65);
  opacity: 0;
  transition: opacity 0.12s;
  pointer-events: none;
  overflow: hidden;
}
#${CARD_ID}.visible {
  opacity: 1;
  pointer-events: auto;
}
/* Actions row — full-width top strip, buttons left-aligned with separators */
#${CARD_ID} .ylc-actions {
  display: flex;
  align-items: stretch;
  height: 30px;
  border-bottom: 1px solid #1c1c1c;
  background: #0e0e0e;
}
#${CARD_ID} .ylc-icon-btn {
  width: 34px;
  background: transparent;
  border: none;
  border-right: 1px solid #1c1c1c;
  border-radius: 0;
  color: #a855f7;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  flex-shrink: 0;
  transition: background 0.1s, color 0.1s;
}
#${CARD_ID} .ylc-icon-btn:last-child {
  border-right: none;
}
#${CARD_ID} .ylc-icon-btn:hover {
  background: #1a1a1a;
}
#${CARD_ID} .ylc-icon-btn.flash {
  color: #22c55e;
}
#${CARD_ID} .ylc-icon-btn.active {
  color: #22c55e;
}
/* Close — leftmost button, red on hover */
#${CARD_ID} .ylc-close {
  color: #6b7280;
  font-size: 10px;
}
#${CARD_ID} .ylc-close:hover {
  background: #1a0505;
  color: #ef4444;
}
/* Drag handle */
#${CARD_ID} .ylc-drag {
  width: 28px;
  background: transparent;
  border: none;
  border-right: 1px solid #1c1c1c;
  color: #3a3a3a;
  cursor: grab;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 0;
  transition: color 0.1s;
  user-select: none;
  -webkit-user-select: none;
}
#${CARD_ID} .ylc-drag:hover {
  color: #6b7280;
  background: #141414;
}
#${CARD_ID} .ylc-drag:active {
  cursor: grabbing;
}
#${CARD_ID} .ylc-drag.rolling svg {
  animation: ylc-dice-spin 0.65s ease-out forwards;
}
@keyframes ylc-dice-spin {
  0%   { transform: perspective(120px) rotateY(0deg)   rotateX(0deg)   scale(1);    }
  20%  { transform: perspective(120px) rotateY(120deg)  rotateX(60deg)  scale(1.25); }
  45%  { transform: perspective(120px) rotateY(270deg)  rotateX(150deg) scale(1.1);  }
  70%  { transform: perspective(120px) rotateY(400deg)  rotateX(240deg) scale(1.2);  }
  85%  { transform: perspective(120px) rotateY(500deg)  rotateX(300deg) scale(1.05); }
  100% { transform: perspective(120px) rotateY(540deg)  rotateX(360deg) scale(1);    }
}
/* Favicon — pushed to the far right of the actions row */
#${CARD_ID} .ylc-favicon {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  flex-shrink: 0;
  border-left: 1px solid #1c1c1c;
}
#${CARD_ID} .ylc-favicon img {
  width: 14px;
  height: 14px;
  border-radius: 2px;
  display: block;
}
/* Content section: clone + url, fully left-aligned */
#${CARD_ID} .ylc-content {
  padding: 8px 12px 0;
}
#${CARD_ID} .ylc-clone-wrap {
  margin-bottom: 4px;
  overflow: hidden;
  max-height: 2.4em;
  pointer-events: none;
  user-select: none;
}
#${CARD_ID} .ylc-clone-wrap * {
  pointer-events: none !important;
  cursor: default !important;
}
#${CARD_ID} .ylc-url {
  color: #6b7280;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 8px;
  letter-spacing: 0.02em;
}
/* iframe preview */
#${CARD_ID} .ylc-preview-section {
  height: ${COLLAPSED_H}px;
  overflow: hidden;
  transition: height 0.22s ease;
  border-top: 1px solid #1c1c1c;
  background: #0d0d0d;
}
#${CARD_ID} .ylc-preview-section:hover {
  height: ${EXPANDED_H}px;
}
#${CARD_ID} .ylc-iframe {
  width: 900px;
  height: 1500px;
  zoom: 0.4;
  border: none;
  display: block;
  pointer-events: none;
}
#${CARD_ID} .ylc-preview-section:hover .ylc-iframe {
  pointer-events: auto;
}

/* ── iframe-only mode (e.g. ChatGPT conversation links) ───────────────────── */
#${CARD_ID}.ylc-iframe-only {
  padding: 0;
  overflow: hidden;
}
#${CARD_ID}.ylc-iframe-only .ylc-actions,
#${CARD_ID}.ylc-iframe-only .ylc-content {
  display: none;
}
#${CARD_ID}.ylc-iframe-only .ylc-preview-section {
  border-top: none;
  height: 360px;
  transition: none;
}
#${CARD_ID}.ylc-iframe-only .ylc-preview-section:hover {
  height: 360px;
}
#${CARD_ID}.ylc-iframe-only .ylc-iframe {
  /* width + zoom set dynamically via applyIframeMode() */
  pointer-events: auto;
}

/* ── yt-video mode (YouTube — iframe blocked, show enrichment card instead) ── */
#${CARD_ID}.ylc-yt-video .ylc-preview-section {
  display: none;
}

/* ── Open-mode submenu — floats outside the card ──────────────────────────── */
.ylc-open-menu {
  position: fixed;
  z-index: 2147483646;
  background: #111;
  border: 1px solid #2a2a2a;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0,0,0,0.6);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.1s;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 11px;
  min-width: 136px;
}
.ylc-open-menu.visible {
  opacity: 1;
  pointer-events: auto;
}
.ylc-open-menu button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  background: transparent;
  border: none;
  border-bottom: 1px solid #1c1c1c;
  color: #e0e0e0;
  cursor: pointer;
  padding: 7px 12px;
  text-align: left;
  font-family: inherit;
  font-size: inherit;
  transition: background 0.1s, color 0.1s;
  white-space: nowrap;
}
.ylc-open-menu button:last-child {
  border-bottom: none;
}
.ylc-open-menu button:hover {
  background: #1a1a1a;
}
.ylc-open-menu button.ylc-mode-active {
  color: #a855f7;
}

/* ── QR panel — floats outside the card ──────────────────────────────────── */
#ylc-qr-panel {
  position: fixed;
  z-index: 2147483646;
  background: #0e0e0e;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.65);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
}
#ylc-qr-panel.visible {
  opacity: 1;
  pointer-events: auto;
}
#ylc-qr-panel img {
  width: 128px;
  height: 128px;
  border-radius: 4px;
  display: block;
  background: #fff;
  padding: 4px;
}
#ylc-qr-panel .ylc-qr-url {
  font-size: 10px;
  color: #6b7280;
  max-width: 128px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: 0.02em;
}

/* ── Wiki enrichment card ─────────────────────────────────────────────────── */
#${WIKI_CARD_ID} {
  position: fixed;
  z-index: 2147483645;
  width: ${WIKI_W}px;
  background: #111;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  overflow: hidden;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 11px;
  color: #e0e0e0;
  box-shadow: 0 4px 24px rgba(0,0,0,0.65);
  opacity: 0;
  transition: opacity 0.12s;
  pointer-events: none;
}
#${WIKI_CARD_ID}.visible {
  opacity: 1;
  pointer-events: auto;
}
#${WIKI_CARD_ID} .ywc-img {
  width: 100%;
  max-height: 140px;
  object-fit: cover;
  display: block;
}
#${WIKI_CARD_ID} .ywc-text {
  padding: 8px 10px 10px;
  line-height: 1.55;
  color: #9ca3af;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0;
}
`
