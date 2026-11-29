import { Component } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'

// Instead of a blank white screen: show a message, the short technical reason, and a way out.
// Saved data is never touched here.
function Fallback({ error, onRetry }) {
  const { t } = useLanguage()
  const text = String((error && (error.message || error)) || 'unknown').slice(0, 300)
  return (
    <div className="live-page" role="alert">
      <div className="resident-panel">
        <h2>{t('error.title')}</h2>
        <p>{t('error.body')}</p>
        <p><small className="dash-muted">{t('error.reason')}: {text}</small></p>
        <div className="resident-actions">
          <button type="button" className="primary-button" onClick={onRetry}>{t('error.retry')}</button>
          <button type="button" onClick={() => window.location.reload()}>{t('error.reload')}</button>
        </div>
      </div>
    </div>
  )
}

const CHUNK_PATTERN = /dynamically imported module|Loading chunk|Failed to fetch dynamically|error loading dynamically/i

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    // A page file of an older version is gone after an update: reload once to pick up the new version.
    const message = String((error && error.message) || '')
    if (CHUNK_PATTERN.test(message)) {
      try {
        if (sessionStorage.getItem('nargis-chunk-reload') !== '1') {
          sessionStorage.setItem('nargis-chunk-reload', '1')
          window.location.reload()
        }
      } catch {
        // ignore
      }
    }
  }

  render() {
    if (this.state.error) {
      return <Fallback error={this.state.error} onRetry={() => this.setState({ error: null })} />
    }
    return this.props.children
  }
}
