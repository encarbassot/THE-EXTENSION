import { useEffect, useRef, useState } from 'react'
import { getFocusedInput } from '../../../shared/focusedInputStore'
import { InputDropdown, type DropdownOption } from '../../../../elio-react-components/components/elio-inputs/InputDropdown'

interface TranslateResult {
  translation: string
  detectedLang: string
}

export const LANGUAGES = [
  { code: 'auto', name: 'Auto detect' },
  { code: 'en',   name: 'English' },
  { code: 'es',   name: 'Spanish' },
  { code: 'fr',   name: 'French' },
  { code: 'de',   name: 'German' },
  { code: 'it',   name: 'Italian' },
  { code: 'pt',   name: 'Portuguese' },
  { code: 'ru',   name: 'Russian' },
  { code: 'zh',   name: 'Chinese (Simplified)' },
  { code: 'ja',   name: 'Japanese' },
  { code: 'ko',   name: 'Korean' },
  { code: 'ar',   name: 'Arabic' },
  { code: 'hi',   name: 'Hindi' },
  { code: 'nl',   name: 'Dutch' },
  { code: 'pl',   name: 'Polish' },
  { code: 'tr',   name: 'Turkish' },
  { code: 'sv',   name: 'Swedish' },
  { code: 'da',   name: 'Danish' },
  { code: 'uk',   name: 'Ukrainian' },
  { code: 'cs',   name: 'Czech' },
]

const LANG_OPTIONS_SOURCE: DropdownOption<string>[] = LANGUAGES.map(l => ({ value: l.code, label: l.name }))
const LANG_OPTIONS_TARGET: DropdownOption<string>[] = LANGUAGES.filter(l => l.code !== 'auto').map(l => ({ value: l.code, label: l.name }))

async function translate(text: string, langpair: string): Promise<TranslateResult> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langpair}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('request failed')
  const data = await res.json() as {
    responseStatus: number
    responseData: { translatedText: string; detectedLanguage?: { language: string } }
    detectedLanguage?: { language: string }
  }
  if (data.responseStatus !== 200) throw new Error('translation failed')
  const detected = data.detectedLanguage?.language ?? data.responseData.detectedLanguage?.language ?? '?'
  return { translation: data.responseData.translatedText, detectedLang: detected }
}

// ── Pinned languages storage ─────────────────────────────────────────────────

function getPinned(): Promise<string[]> {
  return new Promise(resolve =>
    chrome.storage.local.get('starredLangs', r => resolve((r.starredLangs as string[]) ?? []))
  )
}
function savePinned(pins: string[]): Promise<void> {
  return new Promise(resolve => chrome.storage.local.set({ starredLangs: pins }, resolve))
}

// ── Translate widget ─────────────────────────────────────────────────────────

interface WidgetProps {
  onClose: () => void
  onInject: (text: string) => void
  initialText?: string
}

export function TranslateWidget({ onClose, onInject, initialText }: WidgetProps) {
  const [sourceText, setSourceText] = useState(initialText ?? '')
  const [sourceLang, setSourceLang] = useState('auto')
  const [targetLang, setTargetLang] = useState('en')
  const [result, setResult] = useState<TranslateResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [pinned, setPinned] = useState<string[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    getPinned().then(setPinned)
    textareaRef.current?.focus()
  }, [])

  // Auto-translate if initialText provided
  useEffect(() => {
    if (initialText) triggerTranslate(initialText, 'auto', 'en')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function triggerTranslate(text: string, src: string, tgt: string) {
    if (!text.trim()) { setResult(null); setError(false); setLoading(false); return }
    setLoading(true); setError(false)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      try {
        const langpair = src === 'auto' ? `autodetect|${tgt}` : `${src}|${tgt}`
        const r = await translate(text.trim(), langpair)
        setResult(r); setLoading(false)
      } catch {
        setError(true); setLoading(false)
      }
    }, 400)
  }

  useEffect(() => {
    triggerTranslate(sourceText, sourceLang, targetLang)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [sourceText, sourceLang, targetLang]) // eslint-disable-line react-hooks/exhaustive-deps

  const handlePinChange = (next: string[]) => {
    void savePinned(next)
    setPinned(next)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && result) {
      e.preventDefault()
      onInject(result.translation)
    }
  }

  return (
    <>
      <div className="translate-lang-row">
        <InputDropdown
          options={LANG_OPTIONS_SOURCE}
          value={sourceLang}
          onChange={v => { setSourceLang(v ?? 'auto'); setResult(null) }}
          pinnable
          searchable
          pinnedValues={pinned}
          onPinChange={handlePinChange}
          style={{ flex: 1, minWidth: 0 }}
        />
        <span className="translate-arrow">→</span>
        <InputDropdown
          options={LANG_OPTIONS_TARGET}
          value={targetLang}
          onChange={v => { setTargetLang(v ?? 'en'); setResult(null) }}
          pinnable
          searchable
          pinnedValues={pinned}
          onPinChange={handlePinChange}
          style={{ flex: 1, minWidth: 0 }}
        />
      </div>

      <textarea
        ref={textareaRef}
        className="translate-textarea"
        value={sourceText}
        onChange={e => setSourceText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="type text to translate…"
        rows={3}
        spellCheck={false}
      />

      {loading && <div className="loading">translating…</div>}

      {error && (
        <div className="error-row">
          <span>⚠</span>
          <span>Translation failed — check connection</span>
        </div>
      )}

      {result && !loading && !error && (
        <>
          <div className="translate-result" onClick={() => onInject(result.translation)}>
            <span className="translate-result-lang">{result.detectedLang} →</span>
            <span className="translate-result-text">{result.translation}</span>
          </div>
          <div className="translate-inject-hint">
            {getFocusedInput()
              ? <><span className="translate-inject-key">⌘↵</span> inject into field</>
              : <><span className="translate-inject-key">⌘↵</span> copy to clipboard</>
            }
            <span className="translate-inject-sep">·</span>
            <span style={{ opacity: 0.5 }}>click to copy</span>
          </div>
        </>
      )}

      {!sourceText.trim() && !loading && !error && !result && (
        <div className="empty-state" style={{ padding: '12px 16px' }}>
          type above — result appears here
        </div>
      )}
    </>
  )
}
