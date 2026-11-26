
import { useMemo, useState } from 'react'
import { useMessData } from '../store/messData.js'

function ResidentManagement() {
  const [data, updateMessData] = useMessData()
  const residents = data.residents || []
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
      alert('Resident-এর নাম এবং Batch নির্বাচন করুন।')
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

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function deleteResident(resident) {
    if (window.confirm(`আপনি কি ${resident.name}-কে Delete করতে চান?`)) {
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
          <h2>Resident Management</h2>
          <p>সকল Resident-এর তথ্য পরিচালনা করুন</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          + নতুন Resident
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>মোট Resident</span>
          <h2>{residents.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>Senior Group</span>
          <h2>{seniorCount}</h2>
        </div>

        <div className="resident-stat-card">
          <span>Junior Group</span>
          <h2>{juniorCount}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>
              {editingId !== null ? 'Resident Edit করুন' : 'নতুন Resident যোগ করুন'}
            </h3>

            <form onSubmit={saveResident}>
              <label>Resident-এর নাম</label>
              <input
                type="text"
                value={form.name}
                onChange={(event) => updateForm('name', event.target.value)}
                placeholder="নাম লিখুন"
                required
              />

              <label>Group</label>
              <select
                value={form.batch}
                onChange={(event) => updateForm('batch', event.target.value)}
              >
                <option value="Senior Group">Senior Group</option>
                <option value="Junior Group">Junior Group</option>
              </select>

              <label>Batch / Room</label>
              <select
                value={form.room}
                onChange={(event) => updateForm('room', event.target.value)}
                required
              >
                <option value="">Batch নির্বাচন করুন</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.name}>
                    {batch.name}
                  </option>
                ))}
              </select>

              <label>Status</label>
              <select
                value={form.status}
                onChange={(event) => updateForm('status', event.target.value)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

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
            placeholder="নাম বা Batch দিয়ে খুঁজুন..."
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
                <th>নাম</th>
                <th>Group</th>
                <th>Batch / Room</th>
                <th>Status</th>
                <th>Action</th>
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
                        {resident.batch === 'Senior Group' ? 'Senior' : 'Junior'}
                      </span>
                    </div>
                  </td>

                  <td>{resident.batch}</td>
                  <td>{resident.room}</td>
                  <td>{resident.status}</td>

                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(resident)}>
                        Edit
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteResident(resident)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredResidents.length === 0 && (
                <tr>
                  <td colSpan="5">কোনো Resident পাওয়া যায়নি।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>মোট {filteredResidents.length} জন Resident দেখানো হচ্ছে।</p>
      </div>
    </div>
  )
}

export default ResidentManagement
