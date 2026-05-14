import { setFocusedInput } from '../shared/focusedInputStore'
import { PlaneManager } from './planes/PlaneManager'
import { SelectionInterceptor } from './tools/selection/SelectionInterceptor'
import { ContextMenuEnhancer } from './tools/context-menu/ContextMenuEnhancer'
import { TTSPlayer } from './features/tts'
import { loadKeybindings } from '../shared/keybindingStore'
import { registerAllBlocks } from '../blocks/index'
import { CredentialDetector } from './tools/credentials/CredentialDetector'
import { InputExpander } from './tools/input/InputExpander'
import { LinkEnhancer } from './tools/link/LinkEnhancer'
import { ImageEnhancer } from './tools/image/ImageEnhancer'
import { runAdapters } from './adapters/index'

function isSuppressed(): Promise<boolean> {
  return new Promise((resolve) => {
    const host = location.hostname.replace(/^www\./, '')
    chrome.storage.local.get(['blacklist', 'snoozed'], (r) => {
      const list = (r.blacklist as string[]) ?? []
      if (list.includes(host)) { resolve(true); return }
      const snoozed = (r.snoozed as Record<string, number>) ?? {}
      if (snoozed[host] && Date.now() < snoozed[host]) { resolve(true); return }
      resolve(false)
    })
  })
}

async function bootstrap() {
  if (document.getElementById('yggdrasil-bifrost-host')) return
  if (await isSuppressed()) return

  await loadKeybindings()
  registerAllBlocks()

  const planes = new PlaneManager()
  const { shadow } = planes

  const ttsPlayer = new TTSPlayer(shadow)

  new SelectionInterceptor()

  new ContextMenuEnhancer(shadow, { shadow, player: ttsPlayer })

  document.addEventListener('focusin', (e) => {
    const t = e.target
    if (!(t instanceof Element)) return
    if (t.id === 'yggdrasil-bifrost-host') return
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) {
      setFocusedInput({ element: t })
    } else {
      setFocusedInput(null)
    }
  })

  document.addEventListener('copy', () => {
    const text = window.getSelection()?.toString().trim()
    if (text) {
      try { chrome.runtime.sendMessage({ type: 'CLIPBOARD_LOG', text, url: location.href }) } catch { /* ignore */ }
    }
  })

  new InputExpander()

  const credentialDetector = new CredentialDetector((form) => {
    try {
      chrome.runtime.sendMessage({
        type: 'CREDENTIAL_FORM_DETECTED',
        url:              form.formUrl,
        pageTitle:        form.pageTitle,
        hasEmailField:    String(form.emailField    !== null),
        hasPasswordField: String(form.passwordField !== null),
      })
    } catch { /* extension context may be invalidated on navigation */ }
  })
  credentialDetector.start()

  new LinkEnhancer()
  new ImageEnhancer()
  runAdapters()
}

if (document.body) {
  bootstrap()
} else {
  document.addEventListener('DOMContentLoaded', bootstrap)
}
