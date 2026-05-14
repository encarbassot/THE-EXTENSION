// ── CredentialDetector ────────────────────────────────────────────────────────
// Scans the DOM for login forms (email + password fields).
// Uses MutationObserver to handle SPAs where form appears after initial load.

export interface DetectedCredentialForm {
  emailField: HTMLInputElement | null
  passwordField: HTMLInputElement | null
  formUrl: string
  pageTitle: string
}

type DetectionCallback = (form: DetectedCredentialForm) => void

const EMAIL_PATTERNS = /email|e-?mail|user(?:name)?|login|account/i

function findEmailInput(root: Document | ShadowRoot = document): HTMLInputElement | null {
  // Explicit type first
  const byType = root.querySelector<HTMLInputElement>('input[type="email"]')
  if (byType) return byType

  // Autocomplete hints
  const byAuto = root.querySelector<HTMLInputElement>(
    'input[autocomplete="email"], input[autocomplete="username"]',
  )
  if (byAuto) return byAuto

  // Heuristic: visible text inputs whose name/id/placeholder match email patterns
  const candidates = root.querySelectorAll<HTMLInputElement>(
    'input[type="text"], input:not([type])',
  )
  for (const el of candidates) {
    const hint = `${el.name} ${el.id} ${el.placeholder} ${el.getAttribute('aria-label') ?? ''}`
    if (EMAIL_PATTERNS.test(hint)) return el
  }

  return null
}

function findPasswordInput(root: Document | ShadowRoot = document): HTMLInputElement | null {
  return root.querySelector<HTMLInputElement>('input[type="password"]') ?? null
}

function hasLoginForm(root: Document | ShadowRoot = document): boolean {
  return findPasswordInput(root) !== null
}

export class CredentialDetector {
  private observer: MutationObserver | null = null
  private callback: DetectionCallback
  private lastFormSignature = ''

  constructor(callback: DetectionCallback) {
    this.callback = callback
  }

  start(): void {
    this.scan()
    this.observer = new MutationObserver(() => this.scan())
    this.observer.observe(document.body, { childList: true, subtree: true })
  }

  stop(): void {
    this.observer?.disconnect()
    this.observer = null
  }

  fill(emailField: HTMLInputElement | null, email: string, passwordField: HTMLInputElement | null, password: string): void {
    if (emailField) {
      setNativeValue(emailField, email)
    }
    if (passwordField) {
      setNativeValue(passwordField, password)
    }
  }

  private scan(): void {
    if (!hasLoginForm()) {
      this.lastFormSignature = ''
      return
    }

    const emailField    = findEmailInput()
    const passwordField = findPasswordInput()

    // Debounce: only fire callback when form composition changes
    const sig = `${emailField?.name ?? ''}|${emailField?.id ?? ''}|${passwordField?.name ?? ''}|${passwordField?.id ?? ''}`
    if (sig === this.lastFormSignature) return
    this.lastFormSignature = sig

    this.callback({
      emailField,
      passwordField,
      formUrl:   location.href,
      pageTitle: document.title,
    })
  }
}

// React-friendly programmatic value setter that triggers onChange handlers
function setNativeValue(el: HTMLInputElement, value: string): void {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set
  nativeInputValueSetter?.call(el, value)
  el.dispatchEvent(new Event('input',  { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
