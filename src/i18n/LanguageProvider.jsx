import { useCallback, useEffect, useMemo, useState } from 'react'
import { LanguageContext } from './LanguageContext.js'
import { LANGUAGE_KEY, displayValue, translate } from './translations.js'

function readCode() {
  try {
    return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'bn'
  } catch {
    return 'bn'
  }
}

export default function LanguageProvider({ children }) {
  const [code, setCode] = useState(readCode)

  // Keep the page's lang attribute in sync (screen readers, fonts, spell check).
  useEffect(() => {
    document.documentElement.lang = code
  }, [code])

  // Another tab changed the language.
  useEffect(() => {
    function onStorage(event) {
      if (event.key === LANGUAGE_KEY) setCode(readCode())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setLanguage = useCallback((value) => {
    const next = value === 'English' || value === 'en' ? 'en' : 'bn'
    setCode(next)
    try {
      localStorage.setItem(LANGUAGE_KEY, next)
    } catch {
      // Storage unavailable: language still changes for this session.
    }
  }, [])

  const value = useMemo(
    () => ({
      code,
      isEnglish: code === 'en',
      language: code === 'en' ? 'English' : 'বাংলা',
      setLanguage,
      t: (key, params) => translate(code, key, params),
      tv: (type, value) => displayValue(code, type, value),
    }),
    [code, setLanguage]
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}
