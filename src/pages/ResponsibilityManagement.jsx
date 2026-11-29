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
} from '../utils/responsibility.js'
import { countPersonRecords, withPersonNameInCollections } from '../utils/collection.js'

// "This month's duties": the people (usually about 20, from different batches) who
// run the mess this month. Managers hold the accounts and the main money; assistants
// collect money from the batches and help in the market. Each month has its own list.
function ResponsibilityManagement() {
  const { t } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const [data, updateMessData] = useMessData()
  const [month, setMonth] = useState(currentMonthKey)
  const [name, setName] = useState('')
  const [batchName, setBatchName] = useState('')
  const [newRole, setNewRole] = useState('assistant')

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

  // Rename inside this month only. If the person already has collection records this month,
  // ask: a spelling fix (new name everywhere this month) or a different person (add a new row).
  async function renamePerson(person, value) {
    const next = value.trim()
    if (!next) {
      fail({ [`name-${person.id}`]: t('form.required') })
      return
    }
    if (next === person.name) return
    const records = countPersonRecords(data, month, person.id)
    if (records > 0) {
      const spelling = await showConfirm(t('resp.renameWarn', { name: person.name, count: records }))
      if (!spelling) return
      updateMessData(withPersonNameInCollections(withMonthName(data, month, person.id, next), month, person.id, next))
      return
    }
    updateMessData(withMonthName(data, month, person.id, next))
  }

  async function addPerson(event) {
    event.preventDefault()
    const cleanName = name.trim()
    if (fail({ name: !cleanName && t('resp.nameRequired'), batch: !batchName && t('resp.batchRequired') })) return
    reset()
    const existing = residents.find(
      (item) =>
        item.name.trim().toLowerCase() === cleanName.toLowerCase() && item.room === batchName
    )
    if (existing && roleOf(existing.id)) {
      await showAlert(t('resp.alreadyAdded'))
      return
    }
    const resident = existing || {
      id: Date.now(),
      name: cleanName,
      batch: newRole === 'manager' ? 'Senior Group' : 'Junior Group',
      room: batchName,
      status: 'Active',
    }
    const base = existing ? data : { ...data, residents: [...residents, resident] }
    updateMessData(withMonthRole(base, month, resident, newRole))
    setName('')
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
          onChange={(event) => event.target.value && setMonth(event.target.value)}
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
        <h3>{t('resp.addTitle')}</h3>
        <form onSubmit={addPerson} className="resident-toolbar" noValidate>
          <input
            {...mark('name', 'resident-search')}
            type="text"
            placeholder={t('resp.namePlaceholder') + ' *'}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              clear('name')
            }}
          />
          <select
            {...mark('batch', 'role-select')}
            value={batchName}
            onChange={(event) => {
              setBatchName(event.target.value)
              clear('batch')
            }}
            aria-label={t('resp.colBatch')}
          >
            <option value="">{t('resp.pickBatch')}</option>
            {batches.map((batch) => (
              <option key={batch.id} value={batch.name}>{batch.name}</option>
            ))}
          </select>
          <select
            className="role-select"
            value={newRole}
            onChange={(event) => setNewRole(event.target.value)}
            aria-label={t('resp.colRole')}
          >
            <option value="manager">{t('resp.manager')}</option>
            <option value="assistant">{t('resp.assistant')}</option>
          </select>
          <button type="submit" className="primary-button">
            {t('resp.add')}
          </button>
          <div style={{ flex: '1 1 100%' }}>
            <FieldError message={errors.name} />
            <FieldError message={errors.batch} />
          </div>
        </form>
      </div>

      <div className="resident-panel">
        <h3>{t('resp.listTitle', { count: team.length })}</h3>
        <small className="dash-muted">{t('resp.nameHint')}</small>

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
              {team.map((person) => (
                <tr key={person.id}>
                  <td>
                    <div className="resp-name-cell">
                      {person.role === 'manager' && <span aria-hidden="true">★</span>}
                      <input
                        key={`${month}-${person.id}-${person.name}`}
                        {...mark(`name-${person.id}`, 'resp-name-input')}
                        type="text"
                        defaultValue={person.name}
                        aria-label={t('resp.colName')}
                        onChange={() => clear(`name-${person.id}`)}
                        onBlur={(event) => renamePerson(person, event.target.value)}
                        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      />
                    </div>
                    <FieldError message={errors[`name-${person.id}`]} />
                  </td>
                  <td>{person.resident.room || '—'}</td>
                  <td>{roleSelect(person.resident, person.role)}</td>
                </tr>
              ))}

              {team.length === 0 && (
                <tr>
                  <td colSpan="3">{t('resp.noOne')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
