
import { useState } from 'react'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError, Req } from '../components/FormBits.jsx'
import { useMessData } from '../store/messData.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { renameBatchInDeposits } from '../services/depositSync.js'
import { getStudents } from '../utils/collection.js'
import { currentMonthKey } from '../utils/responsibility.js'

function BatchManagement() {
  const { t } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const [data, updateMessData] = useMessData()
  const [batchName, setBatchName] = useState('')
  const [editingId, setEditingId] = useState(null)

  const batches = data.batches || []
  const residents = data.residents || []

  const getResidentCount = (batchName) =>
    residents.filter((resident) => resident.room === batchName).length

  const thisMonth = currentMonthKey()
  const activeCount = batches.filter((batch) => !batch.ended).length

  function toggleEnded(batch) {
    updateMessData({
      ...data,
      batches: batches.map((item) =>
        item.id === batch.id ? { ...item, ended: !item.ended } : item
      ),
    })
  }

  function saveBatch(event) {
    event.preventDefault()

    const name = batchName.trim()

    const duplicate = batches.some(
      (batch) =>
        batch.name.toLowerCase() === name.toLowerCase() &&
        batch.id !== editingId
    )

    if (fail({ name: !name ? t('form.required') : duplicate && t('batch.duplicate') })) return
    reset()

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
        ...data,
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
          <span>{t('batch.active')}</span>
          <h2>{activeCount}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('batch.endedCount')}</span>
          <h2>{batches.length - activeCount}</h2>
        </div>
      </div>

      <div className="resident-panel">
        <h3>
          {editingId !== null ? t('batch.editTitle') : t('batch.addTitle')}
        </h3>

        <form onSubmit={saveBatch} className="resident-toolbar" noValidate>
          <label htmlFor="batch-name" style={{ flex: '1 1 100%' }}>{t('batch.nameLabel')}<Req /></label>
          <input
            id="batch-name"
            {...mark('name', 'resident-search')}
            type="text"
            placeholder={t('batch.placeholder')}
            value={batchName}
            onChange={(event) => {
              setBatchName(event.target.value)
              clear('name')
            }}
          />

          <button type="submit" className="primary-button">
            {editingId !== null ? t('common.update') : t('batch.addButton')}
          </button>

          {editingId !== null && (
            <button type="button" onClick={cancelEdit}>
              {t('common.cancel')}
            </button>
          )}
          <div style={{ flex: '1 1 100%' }}><FieldError message={errors.name} /></div>
        </form>
      </div>

      <div className="resident-panel">
        <h3>{t('batch.listTitle')}</h3>
        <p className="dash-muted">{t('batch.endHint')}</p>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('batch.nameHeader')}</th>
                <th>{t('batch.studentsHeader')}</th>
                <th>{t('batch.statusHeader')}</th>
                <th>{t('common.action')}</th>
              </tr>
            </thead>

            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td><strong>{batch.name}</strong></td>
                  <td>{getStudents(data, thisMonth, batch.id)}</td>
                  <td>{batch.ended ? t('batch.statusEnded') : t('batch.statusActive')}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => toggleEnded(batch)}>
                        {batch.ended ? t('batch.reopen') : t('batch.markEnded')}
                      </button>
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
                  <td colSpan="4">{t('batch.noBatches')}</td>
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
