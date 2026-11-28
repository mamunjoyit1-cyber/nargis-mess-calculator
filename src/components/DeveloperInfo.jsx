import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { developer } from '../config/developer.js'

// "Developer information" card (Settings page). Values come from src/config/developer.js.
function DeveloperInfo() {
  const { t } = useLanguage()
  const [photoFailed, setPhotoFailed] = useState(false)
  const showPhoto = developer.photo && !photoFailed

  return (
    <section className="dev-card" aria-label={t('dev.title')}>
      <h3>{t('dev.title')}</h3>

      <div className="dev-main">
        {showPhoto ? (
          <img
            className="dev-photo"
            src={`${import.meta.env.BASE_URL}${developer.photo}`}
            alt={developer.name}
            width="72"
            height="72"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="dev-photo dev-initial" aria-hidden="true">
            {developer.name.trim().charAt(0).toUpperCase()}
          </div>
        )}

        <div>
          <div className="dev-name">{developer.name}</div>
          <div className="dev-role">{t('dev.role')}</div>
        </div>
      </div>

      {(developer.email || developer.phone) && (
        <div className="dev-rows">
          {developer.email && (
            <div>
              <span>{t('dev.email')}</span>
              <a href={`mailto:${developer.email}`}>{developer.email}</a>
            </div>
          )}
          {developer.phone && (
            <div>
              <span>{t('dev.phone')}</span>
              <a href={`tel:${developer.phone.replace(/\s+/g, '')}`}>{developer.phone}</a>
            </div>
          )}
        </div>
      )}

      <p className="dev-note">{t('dev.madeFor')}</p>
      <p className="dev-note">{t('dev.updated', { date: __BUILD_DATE__ })}</p>
    </section>
  )
}

export default DeveloperInfo
