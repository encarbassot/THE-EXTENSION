import type { ElioBlockInstance } from '../ElioBlock'

// ── ElioTriggerLoginFormDetected ──────────────────────────────────────────────
// Fires when a login form (password field) is detected on the current page.
// Data is injected externally by CredentialDetector before pipeline execution.

export const ElioTriggerLoginFormDetected: ElioBlockInstance = {
  manifest: {
    id: 'elio-trigger-login-form-detected',
    name: 'Login Form Detected',
    description: 'Fires when a login form (email/password fields) is found on the page',
    icon: '🔑',
    category: 'trigger',
    color: '#3b82f6',
    inputs: [],
    outputs: [
      { id: 'url',              name: 'Page URL',          type: 'url'  },
      { id: 'pageTitle',        name: 'Page Title',        type: 'text' },
      { id: 'hasEmailField',    name: 'Has Email Field',   type: 'text' },
      { id: 'hasPasswordField', name: 'Has Password Field', type: 'text' },
    ],
  },
  async execute(_inputs, _ctx) {
    // Data is injected externally by CredentialDetector before execution.
    return {}
  },
}
