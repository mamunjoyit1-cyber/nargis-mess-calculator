import { useEffect, useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { currentMonthKey } from '../utils/responsibility.js'
import {
  readDeposits,
  readExpenses,
  readMarkets,
  computeCollection,
  computeManagerCash,
  needsStudentSnapshot,
  withStudentSnapshot,
  withPerHead,
  withCollector,
  withHandover,
  withoutHandover,
  personOptions,
} from '../utils/collection.js'

const money = (amount) =>
  `৳ ${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

function todayLocal() {
  return new Date().toLocaleDateString('en-CA')
}

function CollectionManagement() {
  const { t } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const [data, updateMessData] = useMessData()
  const [month, setMonth] = useState(currentMonthKey)
  const [deposits] = useState(readDeposits)
  const [expenses] = useState(readExpenses)
  const [markets] = useState(readMarkets)
  const [forms, setForms] = useState({})

  const result = useMemo(
    () => computeCollection(data, deposits, month),
    [data, deposits, month]
  )
  const cash = useMemo(
    () => computeManagerCash(data, month, expenses, markets),
    [data, month, expenses, markets]
  )
  const isCurrentMonth = month === currentMonthKey()

  // The current month keeps its saved member list up to date; older months stay frozen.
  useEffect(() => {
    if (needsStudentSnapshot(data, month, currentMonthKey())) {
      updateMessData(withStudentSnapshot(data, month))
    }
  }, [data, month, updateMessData])

  const people = useMemo(() => personOptions(data, month), [data, month])
  const receivers = people.managers.length ? people.managers : people.responsible

  function savePerHead(value) {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount <= 0 || amount === result.perHead) return
    updateMessData(withPerHead(data, month, amount))
  }

  function chooseCollector(row, personId) {
    const all = [...people.responsible, ...people.rest]
    const person = all.find((p) => String(p.id) === personId) || null
    updateMessData(withCollector(data, month, row.batch.id, person))
  }

  function formFor(row) {
    return (
      forms[row.batch.id] || {
        amount: '',
        date: todayLocal(),
        to: receivers[0] ? String(receivers[0].id) : '',
      }
    )
  }

  function setForm(row, patch) {
    setForms((current) => ({ ...current, [row.batch.id]: { ...formFor(row), ...patch } }))
  }

  async function addHandover(row) {
    const form = formFor(row)
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      await showAlert(t('coll.badAmount'))
      return
    }
    if (amount > row.withCollector) {
      await showAlert(t('coll.tooMuch', { rest: money(row.withCollector) }))
      return
    }
    const to = receivers.find((p) => String(p.id) === form.to) || null
    updateMessData(
      withHandover(data, month, row.batch.id, {
        id: Date.now(),
        date: form.date || todayLocal(),
        amount,
        to,
      })
    )
    setForms((current) => ({ ...current, [row.batch.id]: { ...form, amount: '' } }))
  }

  async function removeHandover(row, handover) {
    if (!(await showConfirm(t('coll.confirmDelete'), { danger: true }))) return
    updateMessData(withoutHandover(data, month, row.batch.id, handover.id))
  }

  const { totals } = result

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>{t('coll.title')}</h2>
          <p>{t('coll.subtitle')}</p>
        </div>
      </div>

      <div className="resident-panel report-filter-panel">
        <label htmlFor="coll-month">{t('coll.month')}</label>
        <input
          id="coll-month"
          type="month"
          value={month}
          onChange={(event) => event.target.value && setMonth(event.target.value)}
        />

        <label htmlFor="coll-per-head">{t('coll.perHead')}</label>
        <input
          id="coll-per-head"
          key={`${month}-${result.perHead}`}
          type="number"
          min="1"
          defaultValue={result.perHead}
          onBlur={(event) => savePerHead(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <small>{t('coll.perHeadHint')}</small>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>{t('coll.totalExpected')}</span>
          <h2>{money(totals.expected)}</h2>
        </div>
        <div className="resident-stat-card">
          <span>{t('coll.totalCollected')}</span>
          <h2>{money(totals.collected)}</h2>
        </div>
        <div className="resident-stat-card">
          <span>{t('coll.totalDue')}</span>
          <h2>{money(totals.dueAmount)}</h2>
        </div>
        <div className="resident-stat-card">
          <span>{t('coll.totalHanded')}</span>
          <h2>{money(totals.handed)}</h2>
          <small>{t('coll.totalWith')}: {money(totals.withCollector)}</small>
        </div>
      </div>

      {!result.usingSaved && !isCurrentMonth && (
        <div className="resident-panel coll-note">
          <p>{t('coll.noSnapshot')}</p>
          <button type="button" className="primary-button" onClick={() => updateMessData(withStudentSnapshot(data, month))}>
            {t('coll.saveSnapshot')}
          </button>
        </div>
      )}

      <div className="resident-panel coll-cash">
        <h3>{t('coll.cashTitle')}</h3>
        <p className="dash-muted">{t('coll.cashHint')}</p>
        <div className="coll-numbers">
          <div><small>{t('coll.cashReceived')}</small><strong>{money(cash.monthReceived)}</strong></div>
          <div><small>{t('coll.cashSpent')}</small><strong>{money(cash.monthSpent)}</strong></div>
          <div>
            <small>{t('coll.cashMonthNet')}</small>
            <strong className={cash.monthNet < 0 ? 'dash-bad' : 'dash-good'}>{money(cash.monthNet)}</strong>
          </div>
        </div>
        {cash.perPerson.length > 0 && (
          <div className="coll-cash-people">
            {cash.perPerson.map((row) => (
              <span className="dash-chip" key={row.id}>{row.name}: {money(row.amount)}</span>
            ))}
          </div>
        )}
        <div className="coll-numbers coll-cash-total">
          <div><small>{t('coll.cashReceivedAll')}</small><strong>{money(cash.receivedToDate)}</strong></div>
          <div><small>{t('coll.cashSpentAll')}</small><strong>{money(cash.spentToDate)}</strong></div>
          <div>
            <small>{t('coll.cashInHand')}</small>
            <strong className={cash.inHand < 0 ? 'dash-bad' : 'dash-good'}>{money(cash.inHand)}</strong>
          </div>
        </div>
        {cash.inHand < 0 && <p className="dash-muted">{t('coll.cashNegative')}</p>}
      </div>

      {result.rows.length === 0 && (
        <div className="resident-panel">{t('coll.noBatches')}</div>
      )}

      {result.rows.map((row) => {
        const form = formFor(row)
        return (
          <div className="resident-panel coll-card" key={row.batch.id}>
            <div className="coll-head">
              <h3>{row.batch.name}</h3>
              <span>
                {t('coll.studentsCount', { count: row.count })} ·{' '}
                {t('coll.paidCount', { count: row.paidFull })} ·{' '}
                {t('coll.dueCount', { count: row.dueStudents.length })}
              </span>
            </div>

            <div className="coll-numbers">
              <div><small>{t('coll.expected')}</small><strong>{money(row.expected)}</strong></div>
              <div><small>{t('coll.collected')}</small><strong>{money(row.collected)}</strong></div>
              <div><small>{t('coll.due')}</small><strong>{money(row.dueAmount)}</strong></div>
              <div><small>{t('coll.handed')}</small><strong>{money(row.handed)}</strong></div>
              <div><small>{t('coll.withCollector')}</small><strong>{money(row.withCollector)}</strong></div>
            </div>

            <div className="coll-collector">
              <label>{t('coll.collector')}</label>
              <select
                className="role-select"
                value={row.collector ? String(row.collector.id) : ''}
                onChange={(event) => chooseCollector(row, event.target.value)}
              >
                <option value="">{t('coll.noCollector')}</option>
                {people.responsible.map((p) => (
                  <option key={p.id} value={p.id}>★ {p.name}</option>
                ))}
                {people.rest.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <details>
              <summary>{t('coll.showDetails')}</summary>

              <h4>{t('coll.dueMembers')}</h4>
              {row.count === 0 && <p>{t('coll.noStudents')}</p>}
              {row.count > 0 && row.dueStudents.length === 0 && <p>{t('coll.noneDue')}</p>}
              {row.dueStudents.map((s) => (
                <div className="coll-line" key={s.id}>
                  <span>{s.name}</span>
                  <span>
                    {s.paid > 0
                      ? t('coll.partial', { paid: money(s.paid), rest: money(s.rest) })
                      : t('coll.paidNothing', { rest: money(s.rest) })}
                  </span>
                </div>
              ))}

              <h4>{t('coll.handovers')}</h4>
              {row.handovers.length === 0 && <p>{t('coll.noHandovers')}</p>}
              {row.handovers.map((h) => (
                <div className="coll-line" key={h.id}>
                  <span>{h.date} · {h.to?.name || '-'}</span>
                  <span>
                    {money(h.amount)}{' '}
                    <button type="button" onClick={() => removeHandover(row, h)}>
                      {t('coll.delete')}
                    </button>
                  </span>
                </div>
              ))}

              <div className="coll-form">
                <input
                  type="number"
                  min="1"
                  placeholder={t('coll.amount')}
                  value={form.amount}
                  onChange={(event) => setForm(row, { amount: event.target.value })}
                />
                <input
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm(row, { date: event.target.value })}
                />
                <select
                  className="role-select"
                  value={form.to}
                  onChange={(event) => setForm(row, { to: event.target.value })}
                  aria-label={t('coll.receiver')}
                >
                  {receivers.length === 0 && <option value="">{t('coll.noCollector')}</option>}
                  {receivers.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button type="button" className="primary-button" onClick={() => addHandover(row)}>
                  {t('coll.add')}
                </button>
              </div>
            </details>
          </div>
        )
      })}
    </div>
  )
}

export default CollectionManagement
