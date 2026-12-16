import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ContentProvider } from './content/ContentProvider.tsx'
import { KeybindsProvider } from './lib/KeybindsProvider.tsx'
import { TeachMeProvider } from './components/ai/TeachMe.tsx'
import { ThemeProvider } from './lib/ThemeProvider.tsx'
import { applyTheme, readStoredTheme } from './lib/themeApply.ts'
import { installFlushHandlers } from './lib/flush.ts'

// Apply the saved colours before the first render so there is no flash of the default theme.
applyTheme(readStoredTheme())
// Pending drafts are written before the window closes.
installFlushHandlers()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ContentProvider>
        <KeybindsProvider>
          <TeachMeProvider>
            <App />
          </TeachMeProvider>
        </KeybindsProvider>
      </ContentProvider>
    </ThemeProvider>
  </StrictMode>,
)
