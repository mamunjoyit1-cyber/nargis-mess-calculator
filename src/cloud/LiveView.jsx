import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { subscribePublic } from './cloud.js'
import LoginForm from './LoginForm.jsx'
import DeveloperInfo from '../components/DeveloperInfo.jsx'
import { computeCollection, computeManagerCash, getDeadline, todayKey, batchStatus, paidPercent } from '../utils/collection.js'
import { accDate } from '../utils/accounting.js'
import NoticeList from '../components/NoticeList.jsx'
import { getMonthResponsibility, currentMonthKey, personLabel } from '../utils/responsibility.js'
import { dhakaDateTime } from '../utils/dhaka.js'

const money = (value) => `৳\u00a0${Math.round(Number(value) || 0).toLocaleString('en-US')}`

function parse(text, fallback) {
  try {
    const value = JSON.parse(text)
    return value === null || value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

// The page everybody can open without logging in. It only reads the safe summary
// the managers publish; there is no button that changes anything.
export default function LiveView() {
  const { t, isEnglish, setLanguage } = useLanguage()
  const [docs, setDocs] = useState(null)
  const [error, setError] = useState(false)
  const [month, setMonth] = useState(currentMonthKey)
  const [showLogin, setShowLogin] = useState(false)

  useEffect(() => subscribePublic((next) => setDocs(next), () => setError(true)), [])

  const view = useMemo(() => {
    if (!docs || !docs.main) return null
    const data = {
      batches: docs.main.batches || [],
      collections: parse(docs.main.collections, {}),
      responsibilities: parse(docs.main.responsibilities, {}),
    }
    const expenses = docs.expenses ? parse(docs.expenses.list, []) : []
    const markets = docs.market ? parse(docs.market.list, []) : []
    const notices = docs.notices ? parse(docs.notices.list, []) : []
    return { data, expenses, markets, notices }
  }, [docs])

  const body = useMemo(() => {
    if (!view) return null
    const { data, expenses, markets } = view
    const collection = computeCollection(data, month)
    const cash = computeManagerCash(data, month, expenses, markets)
    const team = getMonthResponsibility(data, month)
    const inMonth = (item) => String(accDate(item) || '').slice(0, 7) === month
    const monthExpenses = expenses.filter(inMonth)
    const monthMarkets = markets.filter(inMonth)
    const payments = []
    collection.rows.forEach((row) => {
      const list = Array.isArray(row.entry?.payments) ? row.entry.payments : []
      list.forEach((p) => payments.push({ ...p, batch: row.batch.name }))
    })
    payments.sort((a, b) => String(b.date).localeCompare(String(a.date)))
    return { collection, cash, team, monthExpenses, monthMarkets, payments, deadline: getDeadline(data, month), today: todayKey() }
  }, [view, month])

  // "Expected" and "unpaid" cards appear only once something has been collected this month
  const started = !!body && body.collection.totals.collected > 0

  const updated = docs && docs.main && docs.main.updatedAt
    ? dhakaDateTime(docs.main.updatedAt, isEnglish)
    : ''

  return (
    <div className="live-page">
      <header className="live-head">
        <div className="live-head-top">
          <div className="live-brand">
            <img className="live-logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
            <div>
              <h1>{t('cloud.liveName')}</h1>
              <div className="live-college">{t('cloud.liveCollege')}</div>
            </div>
          </div>
          <div className="live-head-actions">
            <button type="button" onClick={() => setLanguage(isEnglish ? 'bn' : 'en')}>
              {isEnglish ? 'বাংলা' : 'English'}
            </button>
            <button type="button" className="live-login-btn" onClick={() => setShowLogin((v) => !v)}>
              {t('cloud.loginBtn')}
            </button>
          </div>
        </div>
        <div className="live-head-bottom">
          <span className="live-badge"><span className="live-dot" />{t('cloud.liveBadge')}</span>
          {updated && <small>{t('cloud.updated', { time: updated })}</small>}
        </div>
      </header>

      {showLogin && (
        <div className="resident-panel live-login-panel">
          <LoginForm />
        </div>
      )}

      <div className="live-month">
        <label htmlFor="live-month">📅 {t('cloud.month')}</label>
        <input
          id="live-month"
          type="month"
          value={month}
          onChange={(event) => event.target.value && setMonth(event.target.value)}
        />
      </div>

      {error && <div className="resident-panel live-section"><p className="field-error">{t('cloud.netError')}</p></div>}
      {!docs && !error && <div className="resident-panel live-section"><p>{t('cloud.loading')}</p></div>}
      {docs && !view && <div className="resident-panel live-section"><p>{t('cloud.noData')}</p></div>}

      {body && (
        <>
          <NoticeList notices={view.notices} />

          <div className="live-cards">
            {started && <div className="live-card live-card-blue"><span className="live-card-ic">🎯</span><span>{t('cloud.expected')}</span><strong>{money(body.collection.totals.expected)}</strong></div>}
            <div className="live-card live-card-green"><span className="live-card-ic">✅</span><span>{t('cloud.collected')}</span><strong>{money(body.collection.totals.collected)}</strong></div>
            {started && <div className="live-card live-card-red"><span className="live-card-ic">⏳</span><span>{t('cloud.due')}</span><strong>{money(body.collection.totals.dueAmount)}</strong></div>}
            <div className="live-card live-card-orange"><span className="live-card-ic">🧾</span><span>{t('cloud.spent')}</span><strong>{money(body.cash.monthSpent)}</strong></div>
            <div className="live-card live-card-teal"><span className="live-card-ic">💼</span><span>{t('cloud.cash')}</span><strong>{money(body.cash.inHand)}</strong></div>
          </div>

          <div className="resident-panel live-section">
            <h3><span className="live-ic">💸</span>{t('cloud.expenses')}</h3>
            <div className="table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('cloud.colDate')}</th>
                    <th>{t('cloud.colWhat')}</th>
                    <th>{t('cloud.colAmount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {body.monthExpenses.map((e, index) => (
                    <tr key={e.id || index}>
                      <td>{e.date}</td>
                      <td>{e.title || e.category}</td>
                      <td>{money(e.amount)}</td>
                    </tr>
                  ))}
                  {body.monthExpenses.length === 0 && <tr><td colSpan="3">{t('cloud.none')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="resident-panel live-section">
            <h3><span className="live-ic">🛒</span>{t('cloud.market')}</h3>
            <div className="table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('cloud.colDate')}</th>
                    <th>{t('cloud.colWhat')}</th>
                    <th>{t('cloud.colBuyer')}</th>
                    <th>{t('cloud.colAmount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {body.monthMarkets.map((m, index) => (
                    <tr key={m.id || index}>
                      <td>{m.date}</td>
                      <td>{m.title || (m.items || []).map((i) => i.name).join(', ')}</td>
                      <td>{m.buyer || '—'}</td>
                      <td>{money(m.amount)}</td>
                    </tr>
                  ))}
                  {body.monthMarkets.length === 0 && <tr><td colSpan="4">{t('cloud.none')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div className="resident-panel live-section">
            <h3><span className="live-ic">📋</span>{t('resp.title')}</h3>
            <div className="dash-team-label">{t('resp.managers')}</div>
            <div className="dash-chips">
              {body.team.managers.length === 0 && <span className="dash-muted">—</span>}
              {body.team.managers.map((p) => <span className="dash-chip dash-chip-manager" key={p.id}>★ {personLabel(p)}</span>)}
            </div>
            <div className="dash-team-label" style={{ marginTop: 10 }}>{t('resp.assistants')}</div>
            <div className="dash-chips">
              {body.team.assistants.length === 0 && <span className="dash-muted">—</span>}
              {body.team.assistants.map((p) => <span className="dash-chip" key={p.id}>{personLabel(p)}</span>)}
            </div>
          </div>

          <div className="resident-panel live-section">
            <h3><span className="live-ic">🏠</span>{t('cloud.batches')}</h3>
            {body.deadline && <p className="dash-muted">{t('coll.deadlineShown', { date: body.deadline })}</p>}
            <div className="coll-legend" aria-label={t('coll.legend')}>
              <span className="coll-dot coll-st-paid" />{t('coll.stPaid')}
              <span className="coll-dot coll-st-partial" />{t('coll.stPartial')}
              <span className="coll-dot coll-st-overdue" />{t('coll.stOverdue')}
              <span className="coll-dot coll-st-waiting" />{t('coll.stWaiting')}
            </div>
            <div className="table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('cloud.colBatch')}</th>
                    <th>{t('cloud.colStudents')}</th>
                    <th>{t('cloud.colPaid')}</th>
                    <th>{t('cloud.colDue')}</th>
                    <th className="coll-hide-phone">{t('cloud.colCollected')}</th>
                    <th className="coll-hide-phone">{t('cloud.colDueAmount')}</th>
                    <th>{t('cloud.colCollector')}</th>
                  </tr>
                </thead>
                <tbody>
                  {body.collection.rows.map((row) => (
                    <tr key={row.batch.id} className={`coll-st-${batchStatus(row, body.deadline, body.today)}`}>
                      <td>
                        <strong>{row.batch.name}</strong>
                        <span className="coll-bar" aria-hidden="true"><span style={{ width: `${paidPercent(row)}%` }} /></span>
                      </td>
                      <td>{row.students}</td>
                      <td>{row.paidCount}</td>
                      <td>{row.dueCount}</td>
                      <td className="coll-hide-phone">{money(row.collected)}</td>
                      <td className="coll-hide-phone">{money(row.dueAmount)}</td>
                      <td>{row.collector?.name || '—'}</td>
                    </tr>
                  ))}
                  <tr>
                    <td><strong>{t('cloud.total')}</strong></td>
                    <td><strong>{body.collection.totals.students}</strong></td>
                    <td><strong>{body.collection.totals.paidCount}</strong></td>
                    <td><strong>{body.collection.totals.dueCount}</strong></td>
                    <td className="coll-hide-phone"><strong>{money(body.collection.totals.collected)}</strong></td>
                    <td className="coll-hide-phone"><strong>{money(body.collection.totals.dueAmount)}</strong></td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
            {body.collection.others.some((o) => Number(o.amount) > 0) && (
              <table className="history-table live-others">
                <thead><tr><th>{t('cloud.others')}</th><th>{t('cloud.colCollected')}</th></tr></thead>
                <tbody>
                  {body.collection.others.filter((o) => Number(o.amount) > 0).map((o) => (
                    <tr key={o.id}><td>{o.name}</td><td>{money(o.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="resident-panel live-section">
            <h3><span className="live-ic">💵</span>{t('cloud.payments')}</h3>
            <div className="table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('cloud.colDate')}</th>
                    <th>{t('cloud.colBatch')}</th>
                    <th>{t('cloud.colCount')}</th>
                    <th>{t('cloud.colAmount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {body.payments.map((p, index) => (
                    <tr key={p.id || index}>
                      <td>{p.date}</td>
                      <td>{p.batch}</td>
                      <td>{p.count}</td>
                      <td>{money(p.amount)}</td>
                    </tr>
                  ))}
                  {body.payments.length === 0 && <tr><td colSpan="4">{t('cloud.none')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <DeveloperInfo />
        </>
      )}
    </div>
  )
}
