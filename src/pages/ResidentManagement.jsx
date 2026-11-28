
import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { getResidentDepositSummary, syncResidentToDeposits } from '../services/depositSync.js'

function ResidentManagement() {
  const { t, tv } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const [data, updateMessData] = useMessData()
  const residents = useMemo(() => data.residents || [], [data.residents])
  const batches = data.batches || []

  const emptyForm = {
    name: '',
    batch: 'Junior Group',
    room: batches[0]?.name || '',
    status: 'Active',
  }

  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)

  const seniorCount = residents.filter(
    (resident) => resident.batch === 'Senior Group'
  ).length

  const juniorCount = residents.filter(
    (resident) => resident.batch === 'Junior Group'
  ).length

  const filteredResidents = useMemo(() => {
    return residents.filter((resident) => {
      const matchesSearch =
        resident.name.toLowerCase().includes(search.toLowerCase()) ||
        resident.room.toLowerCase().includes(search.toLowerCase())

      const matchesGroup =
        groupFilter === 'All' || resident.batch === groupFilter

      return matchesSearch && matchesGroup
    })
  }, [residents, search, groupFilter])

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function openAddForm() {
    setForm({
      name: '',
      batch: 'Junior Group',
      room: batches[0]?.name || '',
      status: 'Active',
    })
    setEditingId(null)
    setShowForm(true)
  }

  function openEditForm(resident) {
    setForm({
      name: resident.name,
      batch: resident.batch,
      room: resident.room,
      status: resident.status,
    })
    setEditingId(resident.id)
    setShowForm(true)
  }

  function saveResident(event) {
    event.preventDefault()

    const name = form.name.trim()

    if (!name || !form.room) {
      showAlert(t('resident.needNameBatch'))
      return
    }

    const updatedResidents =
      editingId !== null
        ? residents.map((resident) =>
            resident.id === editingId
              ? { ...resident, ...form, name }
              : resident
          )
        : [
            ...residents,
            {
              ...form,
              name,
              id: Date.now(),
            },
          ]

    updateMessData({
      ...data,
      residents: updatedResidents,
    })

    if (editingId !== null) {
      const saved = updatedResidents.find((resident) => resident.id === editingId)
      if (saved) syncResidentToDeposits(saved)
    }

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  async function deleteResident(resident) {
    const { count, total } = getResidentDepositSummary(resident.id)
    const message = count > 0
      ? t('resident.confirmDeleteWithDeposits', { name: resident.name, count, total: total.toLocaleString() })
      : t('resident.confirmDelete', { name: resident.name })
    if (await showConfirm(message, { danger: true })) {
      updateMessData({
        ...data,
        residents: residents.filter(
          (item) => item.id !== resident.id
        ),
      })
    }
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>{t('resident.title')}</h2>
          <p>{t('resident.subtitle')}</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          {t('resident.add')}
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>{t('resident.total')}</span>
          <h2>{residents.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{tv('group', 'Senior Group')}</span>
          <h2>{seniorCount}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{tv('group', 'Junior Group')}</span>
          <h2>{juniorCount}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>
              {editingId !== null
                ? t('resident.formEditTitle')
                : t('resident.formAddTitle')}
            </h3>

            <form onSubmit={saveResident}>
              <label>{t('resident.nameLabel')}</label>
              <input
                type="text"
                value={form.name}
                onChange={(event) => updateForm('name', event.target.value)}
                placeholder={t('resident.namePlaceholder')}
                required
              />

              <label>{t('common.group')}</label>
              <select
                value={form.batch}
                onChange={(event) => updateForm('batch', event.target.value)}
              >
                <option value="Senior Group">{tv('group', 'Senior Group')}</option>
                <option value="Junior Group">{tv('group', 'Junior Group')}</option>
              </select>

              <label>{t('resident.batchRoom')}</label>
              <select
                value={form.room}
                onChange={(event) => updateForm('room', event.target.value)}
                required
              >
                <option value="">{t('resident.selectBatch')}</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.name}>
                    {batch.name}
                  </option>
                ))}
              </select>

              <label>{t('common.status')}</label>
              <select
                value={form.status}
                onChange={(event) => updateForm('status', event.target.value)}
              >
                <option value="Active">{tv('status', 'Active')}</option>
                <option value="Inactive">{tv('status', 'Inactive')}</option>
              </select>

              <div className="resident-actions">
                <button type="submit" className="primary-button">
                  {editingId !== null ? t('common.update') : t('common.save')}
                </button>
                <button type="button" onClick={cancelForm}>
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="resident-panel">
        <div className="resident-toolbar">
          <input
            className="resident-search"
            type="text"
            placeholder={t('resident.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className="resident-filter"
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="All">{t('resident.allGroups')}</option>
            <option value="Senior Group">{tv('group', 'Senior Group')}</option>
            <option value="Junior Group">{tv('group', 'Junior Group')}</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('common.name')}</th>
                <th>{t('common.group')}</th>
                <th>{t('resident.batchRoom')}</th>
                <th>{t('common.status')}</th>
                <th>{t('common.action')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredResidents.map((resident) => (
                <tr key={resident.id}>
                  <td>
                    <div className="resident-name-cell">
                      <strong>{resident.name}</strong>
                      <span
                        className={`group-badge ${
                          resident.batch === 'Senior Group'
                            ? 'senior-badge'
                            : 'junior-badge'
                        }`}
                      >
                        {tv(
                          'groupShort',
                          resident.batch === 'Senior Group'
                            ? 'Senior Group'
                            : 'Junior Group'
                        )}
                      </span>
                    </div>
                  </td>

                  <td>{tv('group', resident.batch)}</td>
                  <td>{resident.room}</td>
                  <td>{tv('status', resident.status)}</td>

                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(resident)}>
                        {t('common.edit')}
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteResident(resident)}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredResidents.length === 0 && (
                <tr>
                  <td colSpan="5">{t('resident.empty')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>{t('resident.showing', { count: filteredResidents.length })}</p>
      </div>
    </div>
  )
}

export default ResidentManagement
