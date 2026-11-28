
import { useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { renameBatchInDeposits } from '../services/depositSync.js'

function BatchManagement() {
  const { t } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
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
      showAlert(t('batch.duplicate'))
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
      renameBatchInDeposits(oldBatch.name, name)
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

  async function deleteBatch(batch) {
    const count = getResidentCount(batch.name)

    if (count > 0) {
      showAlert(t('batch.hasResidents', { count }))
      return
    }

    if (await showConfirm(t('batch.confirmDelete', { name: batch.name }), { danger: true })) {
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
          <h2>{t('batch.title')}</h2>
          <p>{t('batch.subtitle')}</p>
        </div>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>{t('batch.total')}</span>
          <h2>{batches.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('resident.total')}</span>
          <h2>{totalResidents}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('batch.empty')}</span>
          <h2>
            {batches.filter((batch) => getResidentCount(batch.name) === 0).length}
          </h2>
        </div>
      </div>

      <div className="resident-panel">
        <h3>
          {editingId !== null ? t('batch.editTitle') : t('batch.addTitle')}
        </h3>

        <form onSubmit={saveBatch} className="resident-toolbar">
          <input
            className="resident-search"
            type="text"
            placeholder={t('batch.placeholder')}
            value={batchName}
            onChange={(event) => setBatchName(event.target.value)}
            required
          />

          <button type="submit" className="primary-button">
            {editingId !== null ? t('common.update') : t('batch.addButton')}
          </button>

          {editingId !== null && (
            <button type="button" onClick={cancelEdit}>
              {t('common.cancel')}
            </button>
          )}
        </form>
      </div>

      <div className="resident-panel">
        <h3>{t('batch.listTitle')}</h3>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('batch.nameHeader')}</th>
                <th>{t('batch.countHeader')}</th>
                <th>{t('common.action')}</th>
              </tr>
            </thead>

            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td><strong>{batch.name}</strong></td>
                  <td>{t('batch.countCell', { count: getResidentCount(batch.name) })}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => editBatch(batch)}>
                        {t('common.edit')}
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteBatch(batch)}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {batches.length === 0 && (
                <tr>
                  <td colSpan="3">{t('batch.noBatches')}</td>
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
