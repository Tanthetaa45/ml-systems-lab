/*
 * WHAT THIS FILE IS FOR
 * The browser entry point. index.html loads this script; it finds <div id="root"> and tells React
 * to draw <App/> inside it. It also loads the global CSS (Tailwind).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   make frontend-dev -> Vite serves index.html on :5173 -> <script src="/src/main.tsx">
 *   -> createRoot(...).render(<App/>) -> providers -> router -> AppShell -> current page.
 *
 * ON THE FRONTEND
 * Everything you see at http://localhost:5173 starts here.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/App'
import '@/index.css' // Tailwind styles for the whole app

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('index.html is missing <div id="root">') // fail loudly, not silently

// StrictMode: development-only extra checks (e.g. runs effects twice to expose bugs). No effect in
// production builds.
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
