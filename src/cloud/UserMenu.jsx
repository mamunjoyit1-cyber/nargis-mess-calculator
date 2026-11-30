import { useEffect, useRef, useState } from 'react'
import { useAuth } from './hooks.js'
import { logout } from './cloud.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useDialog } from '../hooks/useDialog.js'

// The round user icon in the top bar. Tap: who is logged in, and a Log out button.
export default function UserMenu() {
  const { t } = useLanguage()
  const { showConfirm } = useDialog()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : box.current && !box.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) return <div className="profile-avatar">A</div>

  async function doLogout() {
    setOpen(false)
    if (await showConfirm(t('cloud.logoutConfirm'))) logout()
  }

  return (
    <div className="user-menu" ref={box}>
      <button
        type="button"
        className="profile-avatar user-menu-button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t('cloud.account')}
        onClick={() => setOpen((value) => !value)}
      >
        {user.username.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="user-menu-pop" role="menu">
          <div className="user-menu-who">
            <strong>{user.username}</strong>
            <small>{user.role === 'admin' ? t('cloud.roleAdmin') : t('cloud.roleManager')}</small>
          </div>
          <button type="button" role="menuitem" className="user-menu-logout" onClick={doLogout}>
            {t('cloud.logout')}
          </button>
        </div>
      )}
    </div>
  )
}
