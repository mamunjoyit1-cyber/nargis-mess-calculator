import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DialogContext } from './DialogContext.js'
import { useLanguage } from '../i18n/useLanguage.js'

// One visible dialog. It is re-created (key) for every new dialog, so its
// text box always starts from that dialog's default value.
function DialogBox({ dialog, onClose }) {
  const { t } = useLanguage()
  const [inputValue, setInputValue] = useState(dialog.defaultValue || '')
  const primaryRef = useRef(null)
  const inputRef = useRef(null)

  const cancelResult =
    dialog.type === 'confirm' ? false : dialog.type === 'prompt' ? null : undefined
  const confirmResult =
    dialog.type === 'confirm' ? true : dialog.type === 'prompt' ? inputValue : undefined

  // Move focus into the dialog; give it back to the opener when it closes.
  useEffect(() => {
    const opener = document.activeElement
    if (dialog.type === 'prompt') {
      inputRef.current?.focus()
      inputRef.current?.select()
    } else {
      primaryRef.current?.focus()
    }
    return () => {
      if (opener && typeof opener.focus === 'function') opener.focus()
    }
  }, [dialog.type])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose(cancelResult)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, cancelResult])

  const confirmLabel =
    dialog.confirmLabel ||
    (dialog.danger
      ? t('common.delete')
      : dialog.type === 'alert'
        ? t('dialog.ok')
        : t('dialog.confirm'))

  return (
    <div
      className="app-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && dialog.type !== 'confirm') {
          onClose(cancelResult)
        }
      }}
    >
      <div
        className="app-dialog"
        role={dialog.type === 'alert' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-describedby="app-dialog-message"
      >
        <p id="app-dialog-message" className="app-dialog-message">
          {dialog.message}
        </p>

        {dialog.type === 'prompt' && (
          <input
            ref={inputRef}
            className="app-dialog-input"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onClose(inputValue)
              }
            }}
          />
        )}

        <div className="app-dialog-actions">
          {dialog.type !== 'alert' && (
            <button
              type="button"
              className="app-dialog-cancel"
              onClick={() => onClose(cancelResult)}
            >
              {t('common.cancel')}
            </button>
          )}
          <button
            type="button"
            ref={primaryRef}
            className={`app-dialog-ok ${dialog.danger ? 'danger' : ''}`}
            onClick={() => onClose(confirmResult)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

// The app's own replacement for window.alert / confirm / prompt.
// Dialogs are shown one at a time; extra ones wait in a queue.
let nextDialogId = 1

export default function DialogProvider({ children }) {
  const [queue, setQueue] = useState([])
  const current = queue[0] || null

  const open = useCallback((dialog) => {
    return new Promise((resolve) => {
      setQueue((items) => [
        ...items,
        { ...dialog, resolve, id: nextDialogId++ },
      ])
    })
  }, [])

  const showAlert = useCallback((message) => open({ type: 'alert', message }), [open])
  const showConfirm = useCallback(
    (message, options = {}) => open({ type: 'confirm', message, ...options }),
    [open]
  )
  const showPrompt = useCallback(
    (message, defaultValue = '') => open({ type: 'prompt', message, defaultValue }),
    [open]
  )

  const close = useCallback(
    (result) => {
      if (!current) return
      current.resolve(result)
      setQueue((items) => items.filter((item) => item.id !== current.id))
    },
    [current]
  )

  const value = useMemo(
    () => ({ showAlert, showConfirm, showPrompt }),
    [showAlert, showConfirm, showPrompt]
  )

  return (
    <DialogContext.Provider value={value}>
      {children}
      {current && <DialogBox key={current.id} dialog={current} onClose={close} />}
    </DialogContext.Provider>
  )
}
