
import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'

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
    date: new Date().toLocaleDateString('en-CA'),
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
      alert('Resident নির্বাচন করুন।')
      return
    }

    const amount = Number(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      alert('সঠিক জমার পরিমাণ লিখুন।')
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

  function deleteDeposit(deposit) {
    if (window.confirm(`${deposit.name}-এর এই জমার রেকর্ড Delete করবেন?`)) {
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
          <h2>জমা ব্যবস্থাপনা</h2>
          <p>Resident-দের জমার হিসাব পরিচালনা করুন</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          + নতুন জমা
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>মোট জমা</span>
          <h2>৳{totalDeposit.toLocaleString('en-IN')}</h2>
        </div>

        <div className="resident-stat-card">
          <span>জমার রেকর্ড</span>
          <h2>{deposits.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>জমা দিয়েছেন</span>
          <h2>{new Set(deposits.map((item) => item.residentId)).size}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>{editingId !== null ? 'জমা Edit করুন' : 'নতুন জমা যোগ করুন'}</h3>

            <form onSubmit={saveDeposit}>
              <label>Resident নির্বাচন করুন</label>
              <select
                value={form.residentId}
                onChange={(event) => updateForm('residentId', event.target.value)}
                required
              >
                <option value="">নাম নির্বাচন করুন</option>
                {residents
                  .filter((resident) => resident.status === 'Active')
                  .map((resident) => (
                    <option key={resident.id} value={resident.id}>
                      {resident.name}
                    </option>
                  ))}
              </select>

              <label>Group</label>
              <input
                type="text"
                value={selectedResident?.batch || ''}
                placeholder="Resident নির্বাচন করুন"
                readOnly
              />

              <label>Batch / Room</label>
              <input
                type="text"
                value={selectedResident?.room || ''}
                placeholder="Resident নির্বাচন করুন"
                readOnly
              />

              <label>জমার পরিমাণ (৳)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(event) => updateForm('amount', event.target.value)}
                placeholder="জমার পরিমাণ লিখুন"
                required
              />

              <label>তারিখ</label>
              <input
                type="date"
                value={form.date}
                onChange={(event) => updateForm('date', event.target.value)}
                required
              />

              <label>বিবরণ</label>
              <input
                type="text"
                value={form.note}
                onChange={(event) => updateForm('note', event.target.value)}
                placeholder="যেমন: মাসিক জমা"
              />

              <div className="resident-actions">
                <button type="submit" className="primary-button">
                  {editingId !== null ? 'Update করুন' : 'Save করুন'}
                </button>
                <button type="button" onClick={cancelForm}>
                  Cancel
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
            placeholder="নাম দিয়ে খুঁজুন..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className="resident-filter"
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="All">সব Group</option>
            <option value="Senior Group">Senior Group</option>
            <option value="Junior Group">Junior Group</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>তারিখ</th>
                <th>Resident</th>
                <th>Group</th>
                <th>Batch</th>
                <th>পরিমাণ</th>
                <th>বিবরণ</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredDeposits.map((deposit) => (
                <tr key={deposit.id}>
                  <td>{deposit.date}</td>
                  <td><strong>{deposit.name}</strong></td>
                  <td>{deposit.group}</td>
                  <td>{deposit.batch}</td>
                  <td>৳{Number(deposit.amount).toLocaleString('en-IN')}</td>
                  <td>{deposit.note || '-'}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(deposit)}>
                        Edit
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteDeposit(deposit)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredDeposits.length === 0 && (
                <tr>
                  <td colSpan="7">কোনো জমার রেকর্ড পাওয়া যায়নি।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>মোট {filteredDeposits.length}টি জমার রেকর্ড দেখানো হচ্ছে।</p>
      </div>
    </div>
  )
}

export default DepositManagement
