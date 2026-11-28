/*
 * WHAT THIS FILE IS FOR
 * Runs before every frontend test file (vite.config.ts -> test.setupFiles).
 *   1. Adds DOM matchers such as expect(el).toBeInTheDocument() / toHaveAttribute(...).
 *   2. Unmounts whatever a test rendered after it finishes, so tests can't affect each other.
 *   3. Stubs browser APIs jsdom doesn't implement (scrolling), so layout code can run in tests.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   npm test / make frontend-check / CI -> Vitest (jsdom = a fake browser DOM) -> this file -> tests.
 */
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout engine: make scroll calls no-ops instead of "not implemented" errors.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
Element.prototype.scrollIntoView = vi.fn()

// Vitest globals are off, so Testing Library can't register its automatic unmount; do it here.
afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})
