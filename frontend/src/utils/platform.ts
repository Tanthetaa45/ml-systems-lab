/*
 * WHAT THIS FILE IS FOR
 * Small platform helpers. modifierKeyLabel(): the symbol for the command key on this OS, used in
 * the "⌘K" hints.
 */
/** "⌘" on Apple devices, "Ctrl" elsewhere. */
export function modifierKeyLabel(): string {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
}
