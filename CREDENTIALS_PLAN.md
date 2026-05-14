# Credentials Tool — Bifrost Integration Plan

## Vision
Password manager baked into the Bifrost extension. User always knows exactly where credentials live and how they're encrypted. Future: sync to personal server, Android app, 2FA.

---

## Architecture Overview

```
Browser Extension (Bifrost)
│
├── content script
│   └── CredentialDetector.ts        ← DOM scanner (Phase 1 ✓)
│
├── blocks/built-in/credentials/
│   ├── ElioTriggerLoginFormDetected  ← fires when form found (Phase 1 ✓)
│   ├── ElioActionSaveCredential      ← encrypt + store (Phase 2)
│   └── ElioActionFillCredential      ← decrypt + autofill (Phase 2)
│
├── credentials/
│   ├── CredentialStore.ts            ← encrypted CRUD (Phase 2)
│   ├── crypto.ts                     ← AES-GCM encryption utils (Phase 2)
│   └── types.ts                      ← shared types
│
└── popup/
    └── CredentialsTab.tsx            ← UI to view/manage vault (Phase 3)
```

---

## Security Model

### Encryption (Phase 2)
- **Algorithm**: AES-GCM 256-bit (Web Crypto API — no deps, native browser)
- **Key derivation**: PBKDF2 from master password (100k iterations, SHA-256)
- **Per-entry IV**: random 12-byte IV per encrypt operation, stored with ciphertext
- **Storage**: `chrome.storage.local` → key `ygg_credentials`
- **Format**:
  ```json
  {
    "version": 1,
    "entries": [
      {
        "id": "uuid",
        "domain": "github.com",
        "username": "eloi@example.com",
        "encryptedPassword": "<base64>",
        "iv": "<base64>",
        "createdAt": 1700000000000,
        "updatedAt": 1700000000000,
        "tags": []
      }
    ]
  }
  ```
- **Where stored**: `chrome.storage.local` — visible at `chrome://extensions` → extension storage inspector. User always knows exactly where.
- **Master password**: never stored. Derived key kept in-memory only for session duration.

### No master password option (Phase 2 alt)
- Use `chrome.storage.session` key (clears on browser close) as encryption key
- Simpler UX but less secure — user decides

---

## Phase 1 — Detection (NOW)

**Goal**: detect when a login form exists on the current page. Emit as pipeline trigger.

### `CredentialDetector.ts`
Scans DOM for login form signals:
- `input[type="password"]` → strong signal
- `input[type="email"]` or `input[autocomplete*="email"]` → email field
- `input[autocomplete="username"]` → username field
- Common name/id patterns: `email`, `user`, `login`, `username`, `pass`, `pwd`

Outputs:
- `formDetected`: boolean
- `emailField`: HTMLInputElement | null
- `passwordField`: HTMLInputElement | null
- `formUrl`: current URL
- `pageTitle`: document title

Uses `MutationObserver` to re-scan on DOM changes (SPAs).

### `ElioTriggerLoginFormDetected` block
- Fires when `CredentialDetector` finds a login form
- Outputs: `url` (text), `pageTitle` (text), `hasEmailField` (text: "true"/"false"), `hasPasswordField` (text: "true"/"false")

---

## Phase 2 — Storage & Fill

### `CredentialStore.ts`
- `saveCredential(entry)` → encrypt password → write to `chrome.storage.local`
- `getCredential(domain)` → read + decrypt
- `listCredentials()` → list domains (passwords stay encrypted)
- `deleteCredential(id)`
- Export/import as encrypted JSON blob (user-controlled backup)

### `ElioActionSaveCredential` block
- Inputs: `email` (text), `password` (text)
- Reads current tab URL for domain
- Encrypts + saves via `CredentialStore`

### `ElioActionFillCredential` block
- Triggered from `ElioTriggerLoginFormDetected`
- Looks up credential for current domain
- Decrypts + fills detected fields via `CredentialDetector.fill(email, password)`

---

## Phase 3 — Popup UI

- New tab in Bifrost popup: "Vault"
- Lists stored domains
- Click entry → show username, masked password (reveal button)
- Add / Edit / Delete
- Import/Export encrypted JSON
- Change master password (re-encrypt all entries)

---

## Phase 4 — Server Sync (CHAT-BETTY)

- CHAT-BETTY server exposes `/vault` endpoint
- **Encrypted payloads only** — server never sees plaintext
- Sync strategy: last-write-wins per entry ID, or CRDTs for conflict-free merge
- Drive storage: encrypted JSON blob, same format as local export
- Auth: same auth token as CHAT-BETTY session

---

## Phase 5 — Android App

- React Native or native app reads same encrypted format
- Shared `crypto.ts` logic (or equivalent Kotlin/Swift)
- Sync via CHAT-BETTY API
- BLE/USB pairing option for local-only sync

---

## Phase 6 — 2FA

Priority order by ease of integration:
1. **TOTP** (RFC 6238) — Google Authenticator compatible, no external service
   - Store TOTP secret alongside credential entry
   - Generate 6-digit code in-extension, fill `input[autocomplete="one-time-code"]`
2. **Email OTP** — trigger email send via CHAT-BETTY, detect OTP in webmail
3. **SMS OTP** — Twilio / AWS SNS integration via CHAT-BETTY backend
4. **WhatsApp OTP** — WhatsApp Business API via CHAT-BETTY backend
5. **WebAuthn/Passkeys** — browser native, no storage needed

---

## File Map (all phases)

```
src/
├── blocks/built-in/
│   ├── ElioTriggerLoginFormDetected.ts   Phase 1
│   ├── ElioActionSaveCredential.ts       Phase 2
│   └── ElioActionFillCredential.ts       Phase 2
├── content/
│   └── CredentialDetector.ts             Phase 1
└── credentials/
    ├── types.ts                           Phase 2
    ├── crypto.ts                          Phase 2
    └── CredentialStore.ts                Phase 2
```

---

## Current Status

- [x] Phase 1 — Detection: `CredentialDetector` + `ElioTriggerLoginFormDetected`
- [ ] Phase 2 — Storage & Fill
- [ ] Phase 3 — Popup UI
- [ ] Phase 4 — Server Sync (CHAT-BETTY)
- [ ] Phase 5 — Android
- [ ] Phase 6 — 2FA
