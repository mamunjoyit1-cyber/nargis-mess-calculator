import { useContext } from 'react'
import { LanguageContext } from './LanguageContext.js'

// Returns { code, isEnglish, language, setLanguage, t, tv }.
//  - code:        'bn' | 'en'
//  - language:    'বাংলা' | 'English' (the old value the app used)
//  - setLanguage: accepts 'bn' | 'en' | 'English' | any other text = Bengali
//  - t(key, params): text from translations.js, e.g. t('x', { count: 3 })
//  - tv(type, value): display name of a saved value, e.g. tv('status', 'Active')
export function useLanguage() {
  const value = useContext(LanguageContext)
  if (!value) {
    throw new Error('useLanguage must be used inside <LanguageProvider>')
  }
  return value
}
