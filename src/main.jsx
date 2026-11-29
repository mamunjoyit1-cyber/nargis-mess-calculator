import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/hind-siliguri/bengali-400.css'
import '@fontsource/hind-siliguri/bengali-500.css'
import '@fontsource/hind-siliguri/bengali-600.css'
import '@fontsource/hind-siliguri/bengali-700.css'
import '@fontsource/hind-siliguri/latin-400.css'
import '@fontsource/hind-siliguri/latin-500.css'
import '@fontsource/hind-siliguri/latin-600.css'
import '@fontsource/hind-siliguri/latin-700.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './index.css'
import App from './App.jsx'
import LanguageProvider from './i18n/LanguageProvider.jsx'
import DialogProvider from './components/DialogProvider.jsx'
import UpdateNotice from './components/UpdateNotice.jsx'
import { requestPersistentStorage } from './services/backupService.js'
import CloudGate from './cloud/CloudGate.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { installStorageWatch } from './cloud/cloud.js'

// Notes every save to the phone's data so it can be sent to the cloud (no page needs changing).
installStorageWatch()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <DialogProvider>
        <ErrorBoundary>
          <CloudGate>
            <App />
          </CloudGate>
        </ErrorBoundary>
        <UpdateNotice />
      </DialogProvider>
    </LanguageProvider>
  </StrictMode>,
)

// Ask the browser to keep this app's saved data even when the phone is short of space.
requestPersistentStorage()
