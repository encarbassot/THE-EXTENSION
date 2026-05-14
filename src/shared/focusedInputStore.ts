import type { FocusedInput } from './types'

let current: FocusedInput = null

export const getFocusedInput = (): FocusedInput => current

export const setFocusedInput = (el: FocusedInput): void => {
  current = el
}

export function injectIntoFocusedInput(value: string): void {
  if (!current) return
  const el = current.element
  const nativeSetter = Object.getOwnPropertyDescriptor(
    el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype,
    'value',
  )?.set
  nativeSetter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export function refocusFocusedInput(): void {
  current?.element.focus()
}
