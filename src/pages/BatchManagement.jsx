
import { useState } from 'react'
import { useMessData } from '../store/messData.js'

function BatchManagement() {
  const [data, updateMessData] = useMessData()
  const [batchName, setBatchName] = useState('')
  const [editingId, setEditingId] = useState(null)

  const batches = data.batches || []
  const residents = data.residents || []

  const getResidentCount = (batchName) =>
    residents.filter((resident) => resident.room === batchName).length

  const totalResidents = residents.length

  function saveBatch(event) {
    event.preventDefault()

    const name = batchName.trim()

    if (!name) return

    const duplicate = batches.some(
      (batch) =>
        batch.name.toLowerCase() === name.toLowerCase() &&
        batch.id !== editingId
    )

    if (duplicate) {
      alert('এই Batch নামটি আগে থেকেই আছে।')
      return
    }

    let updatedBatches

    if (editingId !== null) {
      const oldBatch = batches.find((batch) => batch.id === editingId)

      updatedBatches = batches.map((batch) =>
        batch.id === editingId ? { ...batch, name } : batch
      )

      const updatedResidents = residents.map((resident) =>
        resident.room === oldBatch.name
          ? { ...resident, room: name }
          : resident
      )

      updateMessData({
        batches: updatedBatches,
        residents: updatedResidents,
      })
    } else {
      updatedBatches = [
        ...batches,
        { id: Date.now(), name },
      ]

      updateMessData({
        ...data,
        batches: updatedBatches,
      })
    }

    setBatchName('')
    setEditingId(null)
  }

  function editBatch(batch) {
    setEditingId(batch.id)
    setBatchName(batch.name)
  }

  function deleteBatch(batch) {
    const count = getResidentCount(batch.name)

    if (count > 0) {
      alert(`এই Batch-এ ${count} জন Resident আছে। আগে তাদের অন্য Batch-এ সরাও।`)
      return
    }

    if (window.confirm(`আপনি কি ${batch.name} Delete করতে চান?`)) {
      updateMessData({
        ...data,
        batches: batches.filter((item) => item.id !== batch.id),
      })
    }
  }

  function cancelEdit() {
    setBatchName('')
    setEditingId(null)
  }

  return (
    <div className="resident-page">
      <div className="resident-heading">
        <div>
          <h2>Batch Management</h2>
          <p>মেসের সকল Batch পরিচালনা করুন</p>
        </div>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>মোট Batch</span>
          <h2>{batches.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>মোট Resident</span>
          <h2>{totalResidents}</h2>
        </div>

        <div className="resident-stat-card">
          <span>খালি Batch</span>
          <h2>
            {batches.filter((batch) => getResidentCount(batch.name) === 0).length}
          </h2>
        </div>
      </div>

      <div className="resident-panel">
        <h3>
          {editingId !== null ? 'Batch Edit করুন' : 'নতুন Batch যোগ করুন'}
        </h3>

        <form onSubmit={saveBatch} className="resident-toolbar">
          <input
            className="resident-search"
            type="text"
            placeholder="Batch-এর নাম লিখুন"
            value={batchName}
            onChange={(event) => setBatchName(event.target.value)}
            required
          />

          <button type="submit" className="primary-button">
            {editingId !== null ? 'Update করুন' : '+ Batch যোগ করুন'}
          </button>

          {editingId !== null && (
            <button type="button" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </form>
      </div>

      <div className="resident-panel">
        <h3>Batch List</h3>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>Batch Name</th>
                <th>Resident সংখ্যা</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td><strong>{batch.name}</strong></td>
                  <td>{getResidentCount(batch.name)} জন</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => editBatch(batch)}>
                        Edit
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteBatch(batch)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {batches.length === 0 && (
                <tr>
                  <td colSpan="3">কোনো Batch নেই।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default BatchManagement
