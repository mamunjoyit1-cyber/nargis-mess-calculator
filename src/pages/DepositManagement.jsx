
import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { todayDhaka } from '../utils/dhaka.js'

const STORAGE_KEY = 'nargis-mess-deposits-v1'

function isDemoDeposit(item) {
  return (
    (item.id === 1 &&
      item.residentId === 2 &&
      Number(item.amount) === 5000 &&
      item.date === '2026-11-25') ||
    (item.id === 2 &&
      item.residentId === 1 &&
      Number(item.amount) === 4500 &&
      item.date === '2026-11-24')
  )
}

function readDeposits() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')

    if (!Array.isArray(saved)) return []

    const actualDeposits = saved.filter(
      (item) => !isDemoDeposit(item)
    )

    if (actualDeposits.length !== saved.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(actualDeposits))
    }

    return actualDeposits
  } catch {
    return []
  }
}

function DepositManagement() {
  const { t, tv } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const [data] = useMessData()
  const residents = data.residents || []

  const [deposits, setDeposits] = useState(readDeposits)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const emptyForm = {
    residentId: '',
    amount: '',
    date: todayDhaka(),
    note: '',
  }

  const [form, setForm] = useState(emptyForm)

  function saveDeposits(nextDeposits) {
    setDeposits(nextDeposits)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDeposits))
  }

  const selectedResident = residents.find(
    (resident) => String(resident.id) === String(form.residentId)
  )

  const totalDeposit = deposits.reduce(
    (total, deposit) => total + Number(deposit.amount || 0),
    0
  )

  const filteredDeposits = useMemo(() => {
    return deposits.filter((deposit) => {
      const matchesSearch = (deposit.name || '')
        .toLowerCase()
        .includes(search.toLowerCase())

      const matchesGroup =
        groupFilter === 'All' || deposit.group === groupFilter

      return matchesSearch && matchesGroup
    })
  }, [deposits, search, groupFilter])

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function openAddForm() {
    setForm({ ...emptyForm })
    setEditingId(null)
    setShowForm(true)
  }

  function openEditForm(deposit) {
    setForm({
      residentId: String(deposit.residentId),
      amount: String(deposit.amount),
      date: deposit.date,
      note: deposit.note || '',
    })
    setEditingId(deposit.id)
    setShowForm(true)
  }

  function saveDeposit(event) {
    event.preventDefault()

    if (!selectedResident) {
      showAlert(t('deposit.needResident'))
      return
    }

    const amount = Number(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      showAlert(t('deposit.badAmount'))
      return
    }

    const newDeposit = {
      id: editingId !== null ? editingId : crypto.randomUUID(),
      residentId: selectedResident.id,
      name: selectedResident.name,
      group: selectedResident.batch,
      batch: selectedResident.room,
      amount,
      date: form.date,
      note: form.note.trim(),
    }

    const nextDeposits =
      editingId !== null
        ? deposits.map((deposit) =>
            deposit.id === editingId ? newDeposit : deposit
          )
        : [newDeposit, ...deposits]

    saveDeposits(nextDeposits)
    setShowForm(false)
    setEditingId(null)
    setForm({ ...emptyForm })
  }

  async function deleteDeposit(deposit) {
    if (await showConfirm(t('deposit.confirmDelete', { name: deposit.name }), { danger: true })) {
      saveDeposits(
        deposits.filter((item) => item.id !== deposit.id)
      )
    }
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setForm({ ...emptyForm })
  }

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>{t('deposit.title')}</h2>
          <p>{t('deposit.subtitle')}</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          {t('deposit.add')}
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>{t('deposit.totalAmount')}</span>
          <h2>৳{totalDeposit.toLocaleString('en-IN')}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('deposit.records')}</span>
          <h2>{deposits.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('deposit.depositors')}</span>
          <h2>{new Set(deposits.map((item) => item.residentId)).size}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>
              {editingId !== null
                ? t('deposit.formEditTitle')
                : t('deposit.formAddTitle')}
            </h3>

            <form onSubmit={saveDeposit}>
              <label>{t('deposit.selectResident')}</label>
              <select
                value={form.residentId}
                onChange={(event) => updateForm('residentId', event.target.value)}
                required
              >
                <option value="">{t('deposit.selectName')}</option>
                {residents
                  .filter((resident) => resident.status === 'Active')
                  .map((resident) => (
                    <option key={resident.id} value={resident.id}>
                      {resident.name}
                    </option>
                  ))}
              </select>

              <label>{t('common.group')}</label>
              <input
                type="text"
                value={tv('group', selectedResident?.batch || '')}
                placeholder={t('deposit.selectResident')}
                readOnly
              />

              <label>{t('resident.batchRoom')}</label>
              <input
                type="text"
                value={selectedResident?.room || ''}
                placeholder={t('deposit.selectResident')}
                readOnly
              />

              <label>{t('deposit.amountLabel')}</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(event) => updateForm('amount', event.target.value)}
                placeholder={t('deposit.amountPlaceholder')}
                required
              />

              <label>{t('deposit.date')}</label>
              <input
                type="date"
                value={form.date}
                onChange={(event) => updateForm('date', event.target.value)}
                required
              />

              <label>{t('deposit.note')}</label>
              <input
                type="text"
                value={form.note}
                onChange={(event) => updateForm('note', event.target.value)}
                placeholder={t('deposit.notePlaceholder')}
              />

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
            placeholder={t('deposit.search')}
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
                <th>{t('deposit.date')}</th>
                <th>{t('deposit.colResident')}</th>
                <th>{t('common.group')}</th>
                <th>{t('deposit.colBatch')}</th>
                <th>{t('deposit.colAmount')}</th>
                <th>{t('deposit.note')}</th>
                <th>{t('common.action')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredDeposits.map((deposit) => (
                <tr key={deposit.id}>
                  <td>{deposit.date}</td>
                  <td><strong>{deposit.name}</strong></td>
                  <td>{tv('group', deposit.group)}</td>
                  <td>{deposit.batch}</td>
                  <td>৳{Number(deposit.amount).toLocaleString('en-IN')}</td>
                  <td>{deposit.note || '-'}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(deposit)}>
                        {t('common.edit')}
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteDeposit(deposit)}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredDeposits.length === 0 && (
                <tr>
                  <td colSpan="7">{t('deposit.empty')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>{t('deposit.showing', { count: filteredDeposits.length })}</p>
      </div>
    </div>
  )
}

export default DepositManagement
