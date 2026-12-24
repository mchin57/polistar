import { createRoot } from 'react-dom/client'
import '@fontsource-variable/saira'
import '@fontsource-variable/literata'
import '@fontsource-variable/literata/wght-italic.css'
import './base.css'
import { App } from './App.tsx'
import { applyTheme } from './dialogs/theme.ts'

applyTheme()
createRoot(document.getElementById('root')!).render(<App />)
