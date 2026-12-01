import { useMemo, useState, useSyncExternalStore } from 'react'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError } from '../components/FormBits.jsx'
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
  withDeadline,
  getDeadline,
  todayKey,
  batchStatus,
  paidPercent,
  withStudents,
  withPayment,
  withoutPayment,
  withCollector,
  prepareMonth,
  withHandover,
  withoutHandover,
  syncPaymentToDeposits,
  removePaymentFromDeposits,
  personOptions,
} from '../utils/collection.js'
import { todayDhaka } from '../utils/dhaka.js'

const money = (amount) =>
  `৳\u00a0${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// True on phones: the table shows 5 columns there, so the detail row spans 5 instead of 10.
const PHONE_QUERY = '(max-width: 700px)'
function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(PHONE_QUERY)
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false
  )
}

// ids for new payments / handovers (kept outside the component: it is not a render-time value)
const newId = () => Date.now()

function todayLocal() {
  return todayDhaka()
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
  const [openRows, setOpenRows] = useState({})
  const { errors, fail, clear, mark } = useFormErrors()
  const isPhone = usePhone()

  const result = useMemo(() => computeCollection(data, month), [data, month])
  const cash = useMemo(
    () => computeManagerCash(data, month, expenses, markets),
    [data, month, expenses, markets]
  )
  const people = useMemo(() => personOptions(data, month), [data, month])
  const receivers = people.managers.length ? people.managers : people.responsible

  function savePerHead(value) {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount <= 0) {
      fail({ perHead: t('form.positive') })
      return
    }
    if (amount === result.perHead) return
    updateMessData(withPerHead(data, month, amount))
  }

  function saveDeadline(value) {
    updateMessData(withDeadline(data, month, value))
  }

  function saveStudents(row, value) {
    const count = Number(value)
    if (value === '' || !Number.isInteger(count) || count < 0) {
      fail({ [`students-${row.batch.id}`]: t('form.required') })
      return
    }
    if (count === row.students) return
    updateMessData(withStudents(data, month, row.batch.id, count))
  }

  function payFormFor(row) {
    return payForms[row.batch.id] || { count: '', amount: '', date: todayLocal(), touched: false }
  }

  // Typing the number of people fills the amount (people x per-person) until the amount is typed by hand.
  function setPayForm(row, patch) {
    setPayForms((current) => {
      const form = current[row.batch.id] || payFormFor(row)
      const next = { ...form, ...patch }
      if ('count' in patch && !form.touched) {
        const count = Number(patch.count)
        next.amount = count > 0 ? String(count * result.perHead) : ''
      }
      if ('amount' in patch) next.touched = true
      return { ...current, [row.batch.id]: next }
    })
  }

  const toggleRow = (id) => setOpenRows((current) => ({ ...current, [id]: !current[id] }))

  async function addPayment(row) {
    const form = payFormFor(row)
    const count = Number(form.count)
    const amount = Number(form.amount)
    const id = row.batch.id
    const countBad = !Number.isInteger(count) || count <= 0
    if (
      fail({
        [`students-${id}`]: row.students <= 0 && t('coll.setStudents'),
        [`count-${id}`]:
          row.students > 0 &&
          (countBad ? t('coll.badCount') : count > row.dueCount && t('coll.tooManyPeople', { rest: row.dueCount })),
        [`amount-${id}`]: (!Number.isFinite(amount) || amount <= 0) && t('coll.badAmount'),
      })
    ) {
      return
    }
    const payment = { id: newId(), date: form.date || todayLocal(), count, amount }
    syncPaymentToDeposits(row.batch, payment)
    updateMessData(withPayment(data, month, row.batch.id, payment))
    setPayForms((current) => ({ ...current, [row.batch.id]: { ...form, count: '', amount: '', touched: false } }))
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
    if (
      fail({
        [`hand-${row.batch.id}`]:
          !Number.isFinite(amount) || amount <= 0
            ? t('coll.badAmount')
            : amount > row.withCollector && t('coll.tooMuch', { rest: money(row.withCollector) }),
      })
    ) {
      return
    }
    const to = receivers.find((p) => String(p.id) === form.to) || null
    updateMessData(
      withHandover(data, month, row.batch.id, {
        id: newId(),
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

  async function prepareThisMonth() {
    const out = prepareMonth(data, month)
    if (!out.changed) {
      await showAlert(t('coll.prepareNothing'))
      return
    }
    updateMessData(out.data)
    const items = [
      out.filled.perHead && t('coll.prepPerHead'),
      out.filled.students > 0 && t('coll.prepStudents', { count: out.filled.students }),
      out.filled.collectors > 0 && t('coll.prepCollectors', { count: out.filled.collectors }),
      out.filled.team && t('coll.prepTeam'),
    ].filter(Boolean)
    await showAlert(t('coll.prepareDone', { items: items.join(', ') }))
  }

  const payInputs = (row, withDate) => {
    const pay = payFormFor(row)
    const enter = (event) => event.key === 'Enter' && addPayment(row)
    return (
      <div className="coll-entry">
        <input
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          placeholder={t('coll.quickCount')}
          aria-label={`${row.batch.name} · ${t('coll.payCount')}`}
          value={pay.count}
          {...mark(`count-${row.batch.id}`)}
          onChange={(event) => {
            setPayForm(row, { count: event.target.value })
            clear(`count-${row.batch.id}`)
            clear(`amount-${row.batch.id}`)
          }}
          onKeyDown={enter}
        />
        <input
          type="number"
          min="1"
          inputMode="numeric"
          placeholder={t('coll.quickAmount')}
          aria-label={`${row.batch.name} · ${t('coll.payAmount')}`}
          value={pay.amount}
          {...mark(`amount-${row.batch.id}`)}
          onChange={(event) => {
            setPayForm(row, { amount: event.target.value })
            clear(`amount-${row.batch.id}`)
          }}
          onKeyDown={enter}
        />
        {withDate && (
          <input
            type="date"
            value={pay.date}
            aria-label={t('coll.date')}
            onChange={(event) => setPayForm(row, { date: event.target.value })}
          />
        )}
        <button type="button" className="primary-button" onClick={() => addPayment(row)}>
          {withDate ? t('coll.payAdd') : t('coll.quickAdd')}
        </button>
        <FieldError message={errors[`count-${row.batch.id}`]} />
        <FieldError message={errors[`amount-${row.batch.id}`]} />
      </div>
    )
  }

  const { totals } = result
  const deadline = getDeadline(data, month)
  const today = todayKey()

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
          {...mark('perHead')}
          onChange={() => clear('perHead')}
          onBlur={(event) => savePerHead(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <FieldError message={errors.perHead} />
        <small>{t('coll.perHeadHint')}</small>
        <label htmlFor="coll-deadline" style={{ marginTop: 10, display: 'block' }}>{t('coll.deadline')}</label>
        <input
          id="coll-deadline"
          type="date"
          key={`${month}-${deadline}`}
          defaultValue={deadline}
          onChange={(event) => saveDeadline(event.target.value)}
        />
        <small>{t('coll.deadlineHint')}</small>
        <button type="button" onClick={prepareThisMonth} style={{ marginTop: 10 }}>
          {t('coll.prepare')}
        </button>
        <small>{t('coll.prepareHint')}</small>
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
        <div className="coll-legend" aria-label={t('coll.legend')}>
          <span className="coll-dot coll-st-paid" />{t('coll.stPaid')}
          <span className="coll-dot coll-st-partial" />{t('coll.stPartial')}
          <span className="coll-dot coll-st-overdue" />{t('coll.stOverdue')}
          <span className="coll-dot coll-st-waiting" />{t('coll.stWaiting')}
        </div>

        {result.rows.length === 0 ? (
          <p>{t('coll.noBatches')}</p>
        ) : (
          <div className="table-wrap">
            <table className="history-table coll-table">
              <thead>
                <tr>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('coll.colStudents')}</th>
                  <th className="coll-hide-phone">{t('coll.colPerHead')}</th>
                  <th className="coll-hide-phone">{t('coll.colExpected')}</th>
                  <th><span className="th-long">{t('coll.colPaidCount')}</span><span className="th-short">{t('coll.shortPaid')}</span></th>
                  <th>{t('coll.colCollected')}</th>
                  <th><span className="th-long">{t('coll.colDueCount')}</span><span className="th-short">{t('coll.shortDue')}</span></th>
                  <th className="coll-hide-phone">{t('coll.colDueAmount')}</th>
                  <th className="coll-hide-phone">{t('coll.colPrevDue')}</th>
                  <th className="coll-hide-phone">{t('coll.colNewPay')}</th>
                </tr>
              </thead>
              {result.rows.map((row) => {
                const isOpen = !!openRows[row.batch.id]
                return (
                  <tbody key={row.batch.id}>
                    <tr className={`coll-row coll-st-${batchStatus(row, deadline, today)}`}>
                      <td>
                        <button
                          type="button"
                          className="coll-toggle"
                          aria-expanded={isOpen}
                          aria-label={`${row.batch.name} · ${t('coll.batchTools')}`}
                          onClick={() => toggleRow(row.batch.id)}
                        >
                          <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> <strong>{row.batch.name}</strong>
                        </button>
                        <span className="coll-bar" aria-hidden="true">
                          <span style={{ width: `${paidPercent(row)}%` }} />
                        </span>
                      </td>
                      <td>
                        <input
                          key={`${month}-${row.batch.id}-${row.students}`}
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          defaultValue={row.students}
                          aria-label={`${row.batch.name} · ${t('coll.colStudents')}`}
                          {...mark(`students-${row.batch.id}`, 'coll-students-input')}
                          onChange={() => clear(`students-${row.batch.id}`)}
                          onBlur={(event) => saveStudents(row, event.target.value)}
                          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                        />
                        <FieldError message={errors[`students-${row.batch.id}`]} />
                      </td>
                      <td className="coll-hide-phone">{money(result.perHead)}</td>
                      <td className="coll-hide-phone">{money(row.expected)}</td>
                      <td>{row.paidCount}</td>
                      <td>
                        {money(row.collected)}
                        {row.extra > 0 && (
                          <div className="dash-muted">{t('coll.extraNote', { amount: money(row.extra) })}</div>
                        )}
                      </td>
                      <td>{row.dueCount}</td>
                      <td className={`coll-hide-phone ${row.dueAmount > 0 ? 'dash-bad' : 'dash-good'}`}>{money(row.dueAmount)}</td>
                      <td className="coll-hide-phone">{row.prevDue > 0 ? money(row.prevDue) : '—'}</td>
                      <td className="coll-hide-phone">{payInputs(row, false)}</td>
                    </tr>
                    {isOpen && (
                      <tr className="coll-detail">
                        <td colSpan={isPhone ? 5 : 10}>
                          <div className="coll-info">
                            <div><small>{t('coll.colPerHead')}</small><strong>{money(result.perHead)}</strong></div>
                            <div><small>{t('coll.colExpected')}</small><strong>{money(row.expected)}</strong></div>
                            <div><small>{t('coll.colDueAmount')}</small><strong className={row.dueAmount > 0 ? 'dash-bad' : 'dash-good'}>{money(row.dueAmount)}</strong></div>
                            <div><small>{t('coll.colPrevDue')}</small><strong>{row.prevDue > 0 ? money(row.prevDue) : '—'}</strong></div>
                          </div>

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
                          {payInputs(row, true)}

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
                              value={formFor(row).amount}
                              {...mark(`hand-${row.batch.id}`)}
                              onChange={(event) => {
                                setForm(row, { amount: event.target.value })
                                clear(`hand-${row.batch.id}`)
                              }}
                            />
                            <input
                              type="date"
                              value={formFor(row).date}
                              aria-label={t('coll.date')}
                              onChange={(event) => setForm(row, { date: event.target.value })}
                            />
                            <select
                              className="role-select"
                              value={formFor(row).to}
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
                            <FieldError message={errors[`hand-${row.batch.id}`]} />
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                )
              })}
              <tfoot>
                <tr>
                  <td><strong>{t('coll.total')}</strong></td>
                  <td><strong>{totals.students}</strong></td>
                  <td className="coll-hide-phone"></td>
                  <td className="coll-hide-phone"><strong>{money(totals.expected)}</strong></td>
                  <td><strong>{totals.paidCount}</strong></td>
                  <td><strong>{money(totals.collected)}</strong></td>
                  <td><strong>{totals.dueCount}</strong></td>
                  <td className="coll-hide-phone"><strong>{money(totals.dueAmount)}</strong></td>
                  <td className="coll-hide-phone"><strong>{totals.prevDue > 0 ? money(totals.prevDue) : '—'}</strong></td>
                  <td className="coll-hide-phone"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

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
