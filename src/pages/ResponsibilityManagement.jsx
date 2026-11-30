import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError } from '../components/FormBits.jsx'
import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import {
  currentMonthKey,
  previousMonthKey,
  getMonthResponsibility,
  withMonthRole,
  withCopiedMonth,
  withMonthName,
  withBulkPeople,
  parsePeopleLines,
} from '../utils/responsibility.js'
import { countPersonRecords, withPersonNameInCollections } from '../utils/collection.js'

// "This month's duties": the people (usually about 20, from different batches) who
// run the mess this month. Managers hold the accounts and the main money; assistants
// collect money from the batches and help in the market. Each month has its own list.
const DEFAULT_ROWS = 20

let personCounter = 0
// Module-level id maker (keeps the render functions pure).
function newPersonId() {
  personCounter += 1
  return Date.now() + personCounter
}

function ResponsibilityManagement() {
  const { t } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const [data, updateMessData] = useMessData()
  const [month, setMonth] = useState(currentMonthKey)
  // Empty rows: the table always has at least DEFAULT_ROWS rows; typing a name in an empty
  // row (with its batch picked) adds that person to this month. Empty rows are never saved.
  const [drafts, setDrafts] = useState([])
  const [extraRows, setExtraRows] = useState(0)
  // The one existing row being edited: { id, name, batch, role }. Nothing is saved until Save.
  const [editing, setEditing] = useState(null)
  const [pasteText, setPasteText] = useState('')
  const [pasteRows, setPasteRows] = useState(null)

  const batches = (data.batches || []).filter((batch) => !batch.ended)
  const residents = useMemo(() => data.residents || [], [data.residents])
  const current = useMemo(() => getMonthResponsibility(data, month), [data, month])

  function roleOf(id) {
    if (current.managers.some((person) => person.id === id)) return 'manager'
    if (current.assistants.some((person) => person.id === id)) return 'assistant'
    return ''
  }

  const team = useMemo(() => {
    const rows = [
      ...current.managers.map((person) => ({ ...person, role: 'manager' })),
      ...current.assistants.map((person) => ({ ...person, role: 'assistant' })),
    ]
    return rows.map((person) => ({
      ...person,
      resident: residents.find((item) => item.id === person.id) || { id: person.id, name: person.name },
    }))
  }, [current.managers, current.assistants, residents])

  // People who served in other months but are not in this month's list.
  const pool = useMemo(() => {
    const inMonth = new Set(team.map((person) => person.id))
    return residents
      .filter((item) => item.status !== 'Inactive' && !inMonth.has(item.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'bn'))
  }, [team, residents])

  function changeRole(resident, role) {
    updateMessData(withMonthRole(data, month, resident, role))
  }

  function startEdit(person) {
    reset()
    setEditing({
      id: person.id,
      name: person.name,
      batch: person.resident.room || '',
      role: person.role,
    })
  }

  // Saves one row in one go: name (this month only), batch, role. If the person already has
  // collection records this month, a name change asks: spelling fix or a different person.
  async function saveRow(person) {
    if (!editing || editing.id !== person.id) return
    const newName = editing.name.trim()
    if (fail({ [`name-${person.id}`]: !newName && t('form.required') })) return
    reset()
    let next = data
    if (newName !== person.name) {
      const records = countPersonRecords(data, month, person.id)
      if (records > 0) {
        const spelling = await showConfirm(t('resp.renameWarn', { name: person.name, count: records }))
        if (!spelling) return
        next = withPersonNameInCollections(withMonthName(next, month, person.id, newName), month, person.id, newName)
      } else {
        next = withMonthName(next, month, person.id, newName)
      }
    }
    const oldRoom = person.resident.room || ''
    let resident = person.resident
    if (editing.batch && editing.batch !== oldRoom) {
      resident = { ...resident, room: editing.batch }
      if ((next.residents || []).some((item) => item.id === person.id)) {
        next = {
          ...next,
          residents: next.residents.map((item) => (item.id === person.id ? { ...item, room: editing.batch } : item)),
        }
      }
    }
    if (editing.role !== person.role) {
      next = withMonthRole(next, month, { ...resident, name: newName }, editing.role)
      if (editing.role && newName !== person.name) next = withMonthName(next, month, person.id, newName)
    }
    updateMessData(next)
    setEditing(null)
  }

  // Removes a person from THIS month's list. Blocked when the person already has records this month
  // (payments or handovers), so no record is ever left pointing at nobody.
  async function deleteRow(person) {
    const records = countPersonRecords(data, month, person.id)
    if (records > 0) {
      await showAlert(t('resp.deleteBlocked', { name: person.name, count: records }))
      return
    }
    if (!(await showConfirm(t('resp.deleteConfirm', { name: person.name }), { danger: true }))) return
    updateMessData(withMonthRole(data, month, person.resident, ''))
    reset()
    setEditing(null)
  }

  // "Paste the list": check first (preview with red lines), then add everybody in one go.
  function checkPaste() {
    setPasteRows(parsePeopleLines(pasteText, batches.map((batch) => batch.name)))
  }

  async function addPasted() {
    if (!pasteRows || pasteRows.length === 0 || pasteRows.some((row) => row.error)) return
    const result = withBulkPeople(data, month, pasteRows, newPersonId)
    updateMessData(result.data)
    setPasteText('')
    setPasteRows(null)
    await showAlert(t('resp.pasteDone', { added: result.added, skipped: result.skipped, month }))
  }

  const blankCount = Math.max(0, DEFAULT_ROWS - team.length) + extraRows

  function setDraft(index, patch) {
    setDrafts((current) => {
      const next = [...current]
      next[index] = { name: '', batch: '', role: 'assistant', ...(next[index] || {}), ...patch }
      return next
    })
  }

  // Adds the person of an empty row (Save button): name and batch are required.
  async function commitDraft(index) {
    const row = { name: '', batch: '', role: 'assistant', ...(drafts[index] || {}) }
    const cleanName = row.name.trim()
    if (
      fail({
        [`draft-name-${index}`]: !cleanName && t('resp.nameRequired'),
        [`draft-batch-${index}`]: !row.batch && t('resp.batchRequired'),
      })
    )
      return
    reset()
    const existing = residents.find(
      (item) => item.name.trim().toLowerCase() === cleanName.toLowerCase() && item.room === row.batch
    )
    if (existing && roleOf(existing.id)) {
      await showAlert(t('resp.alreadyAdded'))
      return
    }
    const resident = existing || {
      id: newPersonId(),
      name: cleanName,
      batch: row.role === 'manager' ? 'Senior Group' : 'Junior Group',
      room: row.batch,
      status: 'Active',
    }
    const base = existing ? data : { ...data, residents: [...residents, resident] }
    updateMessData(withMonthRole(base, month, resident, row.role))
    setDrafts((current) => current.filter((_, i) => i !== index))
  }

  async function copyPrevious() {
    const from = previousMonthKey(month)
    const before = getMonthResponsibility(data, from)
    if (before.all.length === 0) {
      await showAlert(t('resp.copyEmpty', { month: from }))
      return
    }
    if (
      current.all.length > 0 &&
      !(await showConfirm(t('resp.copyConfirm', { month: from }), { danger: true }))
    ) {
      return
    }
    updateMessData(withCopiedMonth(data, from, month))
  }

  const names = (list) =>
    list.length ? list.map((person) => person.name).join('، ') : t('resp.notChosen')

  const roleSelect = (resident, value) => (
    <select
      className="role-select"
      value={value}
      onChange={(event) => changeRole(resident, event.target.value)}
    >
      <option value="">{value ? t('resp.remove') : t('resp.none')}</option>
      <option value="manager">{t('resp.manager')}</option>
      <option value="assistant">{t('resp.assistant')}</option>
    </select>
  )

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>{t('resp.title')}</h2>
          <p>{t('resp.subtitle')}</p>
        </div>

        <div className="resident-actions">
          <button type="button" onClick={copyPrevious}>
            {t('resp.copyPrev')}
          </button>
        </div>
      </div>

      <div className="resident-panel report-filter-panel">
        <label htmlFor="resp-month">{t('resp.month')}</label>
        <input
          id="resp-month"
          type="month"
          value={month}
          onChange={(event) => {
            if (!event.target.value) return
            setMonth(event.target.value)
            setDrafts([])
            setExtraRows(0)
            setEditing(null)
          }}
        />
        <small>{t('resp.hint')}</small>
      </div>

      <div className="resident-panel">
        <p>
          <strong>{t('resp.managers')}:</strong> {names(current.managers)}
        </p>
        <p>
          <strong>{t('resp.assistants')}:</strong> {names(current.assistants)}
        </p>
        <small>{t('resp.duties')}</small>
      </div>

      <div className="resident-panel">
        <h3>{t('resp.listTitle', { count: team.length })}</h3>
        <small className="dash-muted">{t('resp.nameHint')}</small>

        <div className="table-wrap">
          <table className="history-table resp-table">
            <thead>
              <tr>
                <th>{t('resp.colNo')}</th>
                <th>{t('resp.colName')}</th>
                <th>{t('resp.colBatch')}</th>
                <th>{t('resp.colRole')}</th>
                <th>{t('resp.colAction')}</th>
              </tr>
            </thead>

            <tbody>
              {team.map((person, rowIndex) => {
                const isEditing = editing && editing.id === person.id
                return (
                  <tr key={person.id} className={isEditing ? 'resp-editing' : ''}>
                    <td>{rowIndex + 1}</td>
                    <td>
                      {isEditing ? (
                        <>
                          <input
                            {...mark(`name-${person.id}`, 'resp-name-input')}
                            type="text"
                            value={editing.name}
                            aria-label={t('resp.colName')}
                            onChange={(event) => {
                              setEditing({ ...editing, name: event.target.value })
                              clear(`name-${person.id}`)
                            }}
                          />
                          <FieldError message={errors[`name-${person.id}`]} />
                        </>
                      ) : (
                        <span className="resp-cell-text">
                          {person.role === 'manager' && <span aria-hidden="true">★ </span>}
                          {person.name}
                        </span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="role-select"
                          value={editing.batch}
                          onChange={(event) => setEditing({ ...editing, batch: event.target.value })}
                          aria-label={t('resp.colBatch')}
                        >
                          {!editing.batch && <option value="">{t('resp.colBatch')}</option>}
                          {editing.batch && !batches.some((b) => b.name === editing.batch) && (
                            <option value={editing.batch}>{editing.batch}</option>
                          )}
                          {batches.map((batch) => (
                            <option key={batch.id} value={batch.name}>{batch.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="resp-cell-text">{person.resident.room || '—'}</span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          className="role-select"
                          value={editing.role}
                          onChange={(event) => setEditing({ ...editing, role: event.target.value })}
                          aria-label={t('resp.colRole')}
                        >
                          <option value="">{t('resp.remove')}</option>
                          <option value="manager">{t('resp.manager')}</option>
                          <option value="assistant">{t('resp.assistant')}</option>
                        </select>
                      ) : (
                        <span className="resp-cell-text">
                          {person.role === 'manager' ? t('resp.manager') : t('resp.assistant')}
                        </span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <div className="resp-actions">
                          <button type="button" className="primary-button" onClick={() => saveRow(person)}>
                            {t('resp.btnSave')}
                          </button>
                          <button type="button" onClick={() => { reset(); setEditing(null) }}>
                            {t('common.cancel')}
                          </button>
                          <button type="button" className="delete-action" onClick={() => deleteRow(person)}>
                            {t('common.delete')}
                          </button>
                        </div>
                      ) : (
                        <div className="resp-actions">
                          <button type="button" onClick={() => startEdit(person)}>
                            {t('resp.btnEdit')}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}

              {Array.from({ length: blankCount }, (_, index) => {
                const row = drafts[index] || { name: '', batch: '', role: 'assistant' }
                return (
                  <tr key={`blank-${index}`} className="resp-blank-row">
                    <td>{team.length + index + 1}</td>
                    <td>
                      <input
                        {...mark(`draft-name-${index}`, 'resp-name-input')}
                        type="text"
                        value={row.name}
                        placeholder={t('resp.blankPlaceholder')}
                        aria-label={t('resp.colName')}
                        onChange={(event) => {
                          setDraft(index, { name: event.target.value })
                          clear(`draft-name-${index}`)
                        }}
                      />
                      <FieldError message={errors[`draft-name-${index}`]} />
                    </td>
                    <td>
                      <select
                        {...mark(`draft-batch-${index}`, 'role-select')}
                        value={row.batch}
                        onChange={(event) => {
                          setDraft(index, { batch: event.target.value })
                          clear(`draft-batch-${index}`)
                        }}
                        aria-label={t('resp.colBatch')}
                      >
                        <option value="">{t('resp.colBatch')}</option>
                        {batches.map((batch) => (
                          <option key={batch.id} value={batch.name}>{batch.name}</option>
                        ))}
                      </select>
                      <FieldError message={errors[`draft-batch-${index}`]} />
                    </td>
                    <td>
                      <select
                        className="role-select"
                        value={row.role}
                        onChange={(event) => setDraft(index, { role: event.target.value })}
                        aria-label={t('resp.colRole')}
                      >
                        <option value="manager">{t('resp.manager')}</option>
                        <option value="assistant">{t('resp.assistant')}</option>
                      </select>
                    </td>
                    <td>
                      <div className="resp-actions">
                        <button type="button" className="primary-button" onClick={() => commitDraft(index)}>
                          {t('resp.btnSave')}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="resident-actions" style={{ marginTop: 10 }}>
          <button type="button" onClick={() => setExtraRows((n) => n + 1)}>
            {t('resp.addRow')}
          </button>
        </div>
      </div>

      <div className="resident-panel">
        <details>
          <summary>
            <strong>{t('resp.pasteTitle')}</strong>
          </summary>
          <p className="dash-muted">{t('resp.pasteHint', { month })}</p>
          <textarea
            className="resp-paste"
            rows={8}
            value={pasteText}
            placeholder={t('resp.pastePlaceholder')}
            onChange={(event) => {
              setPasteText(event.target.value)
              setPasteRows(null)
            }}
          />
          <div className="resident-actions">
            <button type="button" onClick={checkPaste} disabled={!pasteText.trim()}>
              {t('resp.pasteCheck')}
            </button>
            {pasteRows && pasteRows.length > 0 && !pasteRows.some((row) => row.error) && (
              <button type="button" className="primary-button" onClick={addPasted}>
                {t('resp.pasteAdd', { count: pasteRows.length, month })}
              </button>
            )}
          </div>
          {pasteRows && (
            <div className="table-wrap">
              <table className="history-table resp-table">
                <thead>
                  <tr>
                    <th>{t('resp.colNo')}</th>
                    <th>{t('resp.colName')}</th>
                    <th>{t('resp.colBatch')}</th>
                    <th>{t('resp.colRole')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pasteRows.map((row, index) => (
                    <tr key={row.index} className={row.error ? 'resp-bad-row' : ''}>
                      <td>{index + 1}</td>
                      <td>{row.name || '—'}</td>
                      <td>
                        {row.room || '—'}
                        {row.error && <div className="field-error">{t(`resp.pasteErr.${row.error}`)}</div>}
                      </td>
                      <td>{row.role === 'manager' ? t('resp.manager') : t('resp.assistant')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      </div>

      {pool.length > 0 && (
        <div className="resident-panel">
          <details>
            <summary>
              <strong>{t('resp.poolTitle', { count: pool.length })}</strong>
            </summary>
            <p className="dash-muted">{t('resp.poolHint')}</p>
            <div className="table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('resp.colName')}</th>
                    <th>{t('resp.colBatch')}</th>
                    <th>{t('resp.colRole')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pool.map((resident) => (
                    <tr key={resident.id}>
                      <td><strong>{resident.name}</strong></td>
                      <td>{resident.room || '—'}</td>
                      <td>{roleSelect(resident, '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

export default ResponsibilityManagement
