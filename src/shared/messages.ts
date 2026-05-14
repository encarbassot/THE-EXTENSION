/**
 * Typed message contracts for content ↔ service-worker communication.
 * Each domain owns its request/response pair.
 * Add new message types here — never use raw string types outside this file.
 */

// ── TTS ───────────────────────────────────────────────────────────────────────

export interface TtsSpeakMsg      { type: 'TTS_SPEAK';    text: string; voice: string }
export interface TtsStopMsg       { type: 'TTS_STOP' }
export interface TtsGenerateMsg   { type: 'TTS_GENERATE'; text: string; voice: string; tabId: number | null }
export interface TtsErrorMsg      { type: 'TTS_ERROR';    error: string }

// ── Tabs ──────────────────────────────────────────────────────────────────────

export interface OpenTabMsg       { type: 'OPEN_TAB';     payload: { url: string } }

// ── History ───────────────────────────────────────────────────────────────────

export interface GetHistoryMsg    { type: 'GET_HISTORY';  payload?: { query?: string } }
export interface GetHistoryResp   { items: import('./types').HistoryItem[] }

// ── Clipboard ─────────────────────────────────────────────────────────────────

export interface ClipboardLogMsg  { type: 'CLIPBOARD_LOG'; text: string; url: string }

// ── Omnibar ───────────────────────────────────────────────────────────────────

export interface ToggleOmnibarMsg { type: 'TOGGLE_OMNIBAR' }

// ── Media ─────────────────────────────────────────────────────────────────────

export interface FetchImageBytesMsg  { type: 'FETCH_IMAGE_BYTES'; url: string }
export type FetchImageBytesResp =
  | { ok: true;  base64: string; mime: string }
  | { ok: false }

// ── Network ───────────────────────────────────────────────────────────────────

export interface FetchLinkMetaMsg  { type: 'FETCH_LINK_META'; url: string }
export type FetchLinkMetaResp =
  | { ok: true; title: string; description: string; image: string; favicon: string }
  | { ok: false }

// ── Union — all messages the service worker can receive ───────────────────────

export type SwMessage =
  | TtsSpeakMsg
  | TtsStopMsg
  | TtsGenerateMsg
  | OpenTabMsg
  | GetHistoryMsg
  | ClipboardLogMsg
  | FetchImageBytesMsg
  | FetchLinkMetaMsg
