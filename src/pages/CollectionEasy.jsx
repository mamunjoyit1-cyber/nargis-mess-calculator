import { useMemo, useState } from 'react'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError } from '../components/FormBits.jsx'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { currentMonthKey } from '../utils/responsibility.js'
import {
  computeCollection,
  withBatchTotal,
  withOtherAmount,
  withOtherRenamed,
  withOtherAdded,
  withOtherRemoved,
} from '../utils/collection.js'
import CollectionManagement from './CollectionManagement.jsx'

const money = (amount) => `৳ ${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const newId = () => Date.now() + Math.floor(Math.random() * 1000)
const newOtherId = () => `o-${Date.now()}-${Math.floor(Math.random() * 1000)}`

// Simple collection page: one line per batch with the total it paid (just type the new total
// when more comes), the number of students, and extra lines for students/staff/teachers/others.
function CollectionEasy() {
  const { t } = useLanguage()
  const { showConfirm } = useDialog()
  const [data, updateMessData] = useMessData()
  const [month, setMonth] = useState(currentMonthKey)
  const [detailed, setDetailed] = useState(false)
  const [newName, setNewName] = useState('')
  const { errors, fail, clear, mark } = useFormErrors()
  const result = useMemo(() => computeCollection(data, month), [data, month])

  if (detailed) {
    return (
      <div>
        <div className="resident-panel no-print">
          <button type="button" onClick={() => setDetailed(false)}>← {t('ecoll.back')}</button>
        </div>
        <CollectionManagement />
      </div>
    )
  }

  function saveBatchTotal(row, value) {
    const amount = Number(value)
    if (value === '' || !Number.isFinite(amount) || amount < 0) {
      fail({ [`total-${row.batch.id}`]: t('form.required') })
      return
    }
    if (amount === row.collected) return
    updateMessData(withBatchTotal(data, month, row, amount, newId))
  }

  function saveOther(other, value) {
    const amount = Number(value)
    if (value === '' || !Number.isFinite(amount) || amount < 0) {
      fail({ [`other-${other.id}`]: t('form.required') })
      return
    }
    if (amount === Number(other.amount)) return
    updateMessData(withOtherAmount(data, month, other.id, amount))
  }

  function renameOther(other, value) {
    const name = value.trim()
    if (!name || name === other.name) return
    updateMessData(withOtherRenamed(data, month, other.id, name))
  }

  function addOther() {
    const name = newName.trim()
    if (fail({ 'other-new': !name && t('form.required') })) return
    updateMessData(withOtherAdded(data, month, name, newOtherId()))
    setNewName('')
  }

  async function removeOther(other) {
    if (!(await showConfirm(t('ecoll.confirmRemove', { name: other.name }), { danger: true }))) return
    updateMessData(withOtherRemoved(data, month, other.id))
  }

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>{t('ecoll.title')}</h2>
          <p>{t('ecoll.subtitle')}</p>
        </div>
      </div>

      <div className="resident-panel report-filter-panel">
        <label htmlFor="coll-month">{t('coll.month')}</label>
        <input id="coll-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </div>

      <div className="resident-stats coll-stats">
        <div className="resident-stat-card">
          <span>{t('coll.totalCollected')}</span>
          <h2>{money(result.totals.collected)}</h2>
        </div>
      </div>

      <div className="resident-panel">
        <h3>{t('ecoll.batchTitle')}</h3>
        {result.rows.length === 0 ? <p>{t('coll.noBatches')}</p> : (
          <div className="table-wrap">
            <table className="history-table ecoll-table">
              <thead>
                <tr>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('ecoll.colPaid')}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.batch.id}>
                    <td><strong>{row.batch.name}</strong></td>
                    <td>
                      <input
                        key={`${month}-${row.batch.id}-t-${row.collected}`}
                        type="number" min="0" step="any" inputMode="decimal"
                        defaultValue={row.collected}
                        aria-label={`${row.batch.name} · ${t('ecoll.colPaid')}`}
                        {...mark(`total-${row.batch.id}`, 'ecoll-input ecoll-money')}
                        onChange={() => clear(`total-${row.batch.id}`)}
                        onBlur={(e) => saveBatchTotal(row, e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      />
                      <FieldError message={errors[`total-${row.batch.id}`]} />
                    </td>
                  </tr>
                ))}
                <tr className="collrep-total">
                  <td>{t('coll.total')}</td>
                  <td>{money(result.totals.batchCollected)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <small className="dash-muted">{t('ecoll.editHint')}</small>
      </div>

      <div className="resident-panel">
        <h3>{t('ecoll.othersTitle')}</h3>
        <div className="table-wrap">
          <table className="history-table ecoll-table">
            <thead>
              <tr><th>{t('ecoll.colName')}</th><th>{t('ecoll.colPaid')}</th><th /></tr>
            </thead>
            <tbody>
              {result.others.map((other) => (
                <tr key={other.id}>
                  <td>
                    <input
                      key={`${month}-${other.id}-n-${other.name}`}
                      defaultValue={other.name}
                      aria-label={t('ecoll.colName')}
                      className="ecoll-input ecoll-name"
                      onBlur={(e) => renameOther(other, e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    />
                  </td>
                  <td>
                    <input
                      key={`${month}-${other.id}-a-${other.amount}`}
                      type="number" min="0" step="any" inputMode="decimal"
                      defaultValue={other.amount}
                      aria-label={`${other.name} · ${t('ecoll.colPaid')}`}
                      {...mark(`other-${other.id}`, 'ecoll-input ecoll-money')}
                      onChange={() => clear(`other-${other.id}`)}
                      onBlur={(e) => saveOther(other, e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    />
                    <FieldError message={errors[`other-${other.id}`]} />
                  </td>
                  <td><button type="button" className="delete-button" onClick={() => removeOther(other)}>{t('common.delete')}</button></td>
                </tr>
              ))}
              <tr className="collrep-total">
                <td>{t('coll.total')}</td>
                <td>{money(result.totals.others)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        <div className="ecoll-add">
          <input
            id="ecoll-new"
            value={newName}
            placeholder={t('ecoll.newPlaceholder')}
            {...mark('other-new', 'ecoll-input')}
            onChange={(e) => { setNewName(e.target.value); clear('other-new') }}
            onKeyDown={(e) => e.key === 'Enter' && addOther()}
          />
          <button type="button" className="primary-button" onClick={addOther}>+ {t('ecoll.addRow')}</button>
        </div>
        <FieldError message={errors['other-new']} />
      </div>

      <div className="resident-panel">
        <button type="button" onClick={() => setDetailed(true)}>{t('ecoll.detailed')}</button>
        <small className="dash-muted" style={{ display: 'block', marginTop: 6 }}>{t('ecoll.detailedHint')}</small>
      </div>
    </div>
  )
}

export default CollectionEasy
