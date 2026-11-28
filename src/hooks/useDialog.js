import { useContext } from 'react'
import { DialogContext } from '../components/DialogContext.js'

// Returns { showAlert, showConfirm, showPrompt }. All three return a Promise,
// so call sites can `await` them:
//   showAlert('message')                       -> resolves when closed
//   await showConfirm('message', { danger })   -> true / false
//   await showPrompt('message', 'default')     -> text, or null if cancelled
export function useDialog() {
  const value = useContext(DialogContext)
  if (!value) {
    throw new Error('useDialog must be used inside <DialogProvider>')
  }
  return value
}
