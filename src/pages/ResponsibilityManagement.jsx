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
} from '../utils/responsibility.js'

function ResponsibilityManagement() {
  const { t, tv } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const [data, updateMessData] = useMessData()
  const [month, setMonth] = useState(currentMonthKey)

  const residents = useMemo(
    () =>
      (data.residents || [])
        .filter((resident) => resident.status !== 'Inactive')
        .sort((a, b) => {
          if (a.batch !== b.batch) return a.batch === 'Senior Group' ? -1 : 1
          return a.name.localeCompare(b.name, 'bn')
        }),
    [data.residents]
  )

  const current = getMonthResponsibility(data, month)

  function roleOf(id) {
    if (current.managers.some((person) => person.id === id)) return 'manager'
    if (current.assistants.some((person) => person.id === id)) return 'assistant'
    return ''
  }

  function changeRole(resident, role) {
    updateMessData(withMonthRole(data, month, resident, role))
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
        <h3>{t('resp.listTitle')}</h3>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('resp.colName')}</th>
                <th>{t('resp.colBatch')}</th>
                <th>{t('resp.colGroup')}</th>
                <th>{t('resp.colRole')}</th>
              </tr>
            </thead>

            <tbody>
              {residents.map((resident) => (
                <tr key={resident.id}>
                  <td><strong>{resident.name}</strong></td>
                  <td>{resident.room}</td>
                  <td>{tv('groupShort', resident.batch)}</td>
                  <td>
                    <select
                      className="role-select"
                      value={roleOf(resident.id)}
                      onChange={(event) => changeRole(resident, event.target.value)}
                    >
                      <option value="">{t('resp.none')}</option>
                      <option value="manager">{t('resp.manager')}</option>
                      <option value="assistant">{t('resp.assistant')}</option>
                    </select>
                  </td>
                </tr>
              ))}

              {residents.length === 0 && (
                <tr>
                  <td colSpan="4">{t('resp.noResidents')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default ResponsibilityManagement
