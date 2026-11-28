import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { currentMonthKey } from '../utils/responsibility.js'
import {
  readExpenses,
  readMarkets,
  computeCollection,
  computeManagerCash,
  withPerHead,
  withStudents,
  withPayment,
  withoutPayment,
  withCollector,
  withHandover,
  withoutHandover,
  syncPaymentToDeposits,
  removePaymentFromDeposits,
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
  const [expenses] = useState(readExpenses)
  const [markets] = useState(readMarkets)
  const [forms, setForms] = useState({})
  const [payForms, setPayForms] = useState({})

  const result = useMemo(() => computeCollection(data, month), [data, month])
  const cash = useMemo(
    () => computeManagerCash(data, month, expenses, markets),
    [data, month, expenses, markets]
  )
  const people = useMemo(() => personOptions(data, month), [data, month])
  const receivers = people.managers.length ? people.managers : people.responsible

  function savePerHead(value) {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount <= 0 || amount === result.perHead) return
    updateMessData(withPerHead(data, month, amount))
  }

  function saveStudents(row, value) {
    const count = Number(value)
    if (value === '' || !Number.isInteger(count) || count < 0 || count === row.students) return
    updateMessData(withStudents(data, month, row.batch.id, count))
  }

  function payFormFor(row) {
    return payForms[row.batch.id] || { count: '', amount: '', date: todayLocal() }
  }

  function setPayForm(row, patch) {
    setPayForms((current) => ({ ...current, [row.batch.id]: { ...payFormFor(row), ...patch } }))
  }

  async function addPayment(row) {
    const form = payFormFor(row)
    const count = Number(form.count)
    const amount = Number(form.amount)
    if (row.students <= 0) {
      await showAlert(t('coll.setStudents'))
      return
    }
    if (!Number.isInteger(count) || count <= 0) {
      await showAlert(t('coll.badCount'))
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      await showAlert(t('coll.badAmount'))
      return
    }
    if (count > row.dueCount) {
      await showAlert(t('coll.tooManyPeople', { rest: row.dueCount }))
      return
    }
    const payment = { id: Date.now(), date: form.date || todayLocal(), count, amount }
    syncPaymentToDeposits(row.batch, payment)
    updateMessData(withPayment(data, month, row.batch.id, payment))
    setPayForms((current) => ({ ...current, [row.batch.id]: { ...form, count: '', amount: '' } }))
  }

  async function removePayment(row, payment) {
    if (!(await showConfirm(t('coll.confirmDeletePayment'), { danger: true }))) return
    removePaymentFromDeposits(payment.id)
    updateMessData(withoutPayment(data, month, row.batch.id, payment.id))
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

      <div className="resident-panel report-filter-panel coll-filter">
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

      <div className="resident-stats coll-stats">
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
          <small>{t('coll.peopleCount', { count: totals.dueCount })}</small>
        </div>
        <div className="resident-stat-card">
          <span>{t('coll.totalHanded')}</span>
          <h2>{money(totals.handed)}</h2>
          <small>{t('coll.totalWith')}: {money(totals.withCollector)}</small>
        </div>
      </div>

      <div className="resident-panel">
        <h3>{t('coll.tableTitle')}</h3>
        <p className="dash-muted">{t('coll.studentsHint')}</p>

        {result.rows.length === 0 ? (
          <p>{t('coll.noBatches')}</p>
        ) : (
          <div className="table-wrap">
            <table className="history-table coll-table">
              <thead>
                <tr>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('coll.colStudents')}</th>
                  <th>{t('coll.colPerHead')}</th>
                  <th>{t('coll.colExpected')}</th>
                  <th>{t('coll.colPaidCount')}</th>
                  <th>{t('coll.colCollected')}</th>
                  <th>{t('coll.colDueCount')}</th>
                  <th>{t('coll.colDueAmount')}</th>
                  <th>{t('coll.colPrevDue')}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.batch.id}>
                    <td data-label={t('coll.colBatch')}><strong>{row.batch.name}</strong></td>
                    <td data-label={t('coll.colStudents')}>
                      <input
                        className="coll-students-input"
                        key={`${month}-${row.batch.id}-${row.students}`}
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={row.students}
                        aria-label={`${row.batch.name} · ${t('coll.colStudents')}`}
                        onBlur={(event) => saveStudents(row, event.target.value)}
                        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      />
                    </td>
                    <td data-label={t('coll.colPerHead')}>{money(result.perHead)}</td>
                    <td data-label={t('coll.colExpected')}>{money(row.expected)}</td>
                    <td data-label={t('coll.colPaidCount')}>{row.paidCount}</td>
                    <td data-label={t('coll.colCollected')}>
                      {money(row.collected)}
                      {row.extra > 0 && (
                        <div className="dash-muted">{t('coll.extraNote', { amount: money(row.extra) })}</div>
                      )}
                    </td>
                    <td data-label={t('coll.colDueCount')}>{row.dueCount}</td>
                    <td data-label={t('coll.colDueAmount')} className={row.dueAmount > 0 ? 'dash-bad' : 'dash-good'}>{money(row.dueAmount)}</td>
                    <td data-label={t('coll.colPrevDue')}>{row.prevDue > 0 ? money(row.prevDue) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td data-label={t('coll.colBatch')}><strong>{t('coll.total')}</strong></td>
                  <td data-label={t('coll.colStudents')}><strong>{totals.students}</strong></td>
                  <td className="coll-skip-mobile"></td>
                  <td data-label={t('coll.colExpected')}><strong>{money(totals.expected)}</strong></td>
                  <td data-label={t('coll.colPaidCount')}><strong>{totals.paidCount}</strong></td>
                  <td data-label={t('coll.colCollected')}><strong>{money(totals.collected)}</strong></td>
                  <td data-label={t('coll.colDueCount')}><strong>{totals.dueCount}</strong></td>
                  <td data-label={t('coll.colDueAmount')}><strong>{money(totals.dueAmount)}</strong></td>
                  <td data-label={t('coll.colPrevDue')}><strong>{totals.prevDue > 0 ? money(totals.prevDue) : '—'}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {result.rows.map((row) => {
        const form = formFor(row)
        const pay = payFormFor(row)
        return (
          <div className="resident-panel coll-card" key={row.batch.id}>
            <details>
              <summary>
                <strong>{row.batch.name}</strong> — {t('coll.batchTools')}
              </summary>

              <h4>{t('coll.payments')}</h4>
              {row.payments.length === 0 && <p>{t('coll.noPayments')}</p>}
              {row.payments.map((p) => (
                <div className="coll-line" key={p.id}>
                  <span>{p.date} · {t('coll.peopleCount', { count: p.count })}</span>
                  <span>
                    {money(p.amount)}{' '}
                    <button type="button" onClick={() => removePayment(row, p)}>
                      {t('coll.delete')}
                    </button>
                  </span>
                </div>
              ))}
              <div className="coll-form">
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder={t('coll.payCount')}
                  value={pay.count}
                  onChange={(event) => setPayForm(row, { count: event.target.value })}
                />
                <input
                  type="number"
                  min="1"
                  placeholder={t('coll.payAmount')}
                  value={pay.amount}
                  onChange={(event) => setPayForm(row, { amount: event.target.value })}
                />
                <input
                  type="date"
                  value={pay.date}
                  aria-label={t('coll.date')}
                  onChange={(event) => setPayForm(row, { date: event.target.value })}
                />
                <button type="button" className="primary-button" onClick={() => addPayment(row)}>
                  {t('coll.payAdd')}
                </button>
              </div>

              <h4>{t('coll.collector')}</h4>
              <div className="coll-collector">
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
                <small>{t('coll.withCollector')}: {money(row.withCollector)}</small>
              </div>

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
                  aria-label={t('coll.date')}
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
    </div>
  )
}

export default CollectionManagement
