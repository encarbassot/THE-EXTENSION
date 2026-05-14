import type { DropdownGroup } from './InputDropdown/InputDropdown'

export const VOICE_GROUPS: DropdownGroup<string>[] = [
  {
    label: 'English (US) — Female',
    options: [
      { value: 'af_heart',   label: 'Heart'   },
      { value: 'af_alloy',   label: 'Alloy'   },
      { value: 'af_aoede',   label: 'Aoede'   },
      { value: 'af_bella',   label: 'Bella'   },
      { value: 'af_jessica', label: 'Jessica' },
      { value: 'af_kore',    label: 'Kore'    },
      { value: 'af_nicole',  label: 'Nicole'  },
      { value: 'af_nova',    label: 'Nova'    },
      { value: 'af_river',   label: 'River'   },
      { value: 'af_sarah',   label: 'Sarah'   },
      { value: 'af_sky',     label: 'Sky'     },
    ],
  },
  {
    label: 'English (US) — Male',
    options: [
      { value: 'am_adam',    label: 'Adam'    },
      { value: 'am_echo',    label: 'Echo'    },
      { value: 'am_eric',    label: 'Eric'    },
      { value: 'am_fenrir',  label: 'Fenrir'  },
      { value: 'am_liam',    label: 'Liam'    },
      { value: 'am_michael', label: 'Michael' },
      { value: 'am_onyx',    label: 'Onyx'    },
      { value: 'am_puck',    label: 'Puck'    },
      { value: 'am_santa',   label: 'Santa'   },
    ],
  },
  {
    label: 'English (UK) — Female',
    options: [
      { value: 'bf_alice',    label: 'Alice'    },
      { value: 'bf_emma',     label: 'Emma'     },
      { value: 'bf_isabella', label: 'Isabella' },
      { value: 'bf_lily',     label: 'Lily'     },
    ],
  },
  {
    label: 'English (UK) — Male',
    options: [
      { value: 'bm_daniel', label: 'Daniel' },
      { value: 'bm_fable',  label: 'Fable'  },
      { value: 'bm_george', label: 'George' },
      { value: 'bm_lewis',  label: 'Lewis'  },
    ],
  },
]

/** Falls back to af_heart — model only supports English. */
export function detectVoice(_text: string): string {
  return 'af_heart'
}

export const STORAGE_KEY   = 'ttsVoice'
export const DEFAULT_VOICE = 'af_heart'
export const VALID_VOICES  = new Set(VOICE_GROUPS.flatMap(g => g.options.map(o => o.value)))
