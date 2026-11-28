
import { useMemo, useState } from 'react'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'

const STORAGE_KEY = 'nargis-mess-expenses-v1'

// "বাজার" is no longer chosen here (shopping goes in the Market page); old records keep it.
const legacyCategory = 'বাজার'
const categories = [
  'গ্যাস',
  'বিদ্যুৎ',
  'পানি',
  'বাড়ি ভাড়া',
  'পরিবহন',
  'রক্ষণাবেক্ষণ',
  'অন্যান্য',
]

function isDemoExpense(item) {
  return (
    (item.id === 1 &&
      item.title === 'মাসিক বাজার' &&
      Number(item.amount) === 15000 &&
      item.date === '2026-11-25') ||
    (item.id === 2 &&
      item.title === 'গ্যাস বিল' &&
      Number(item.amount) === 1800 &&
      item.date === '2026-11-24')
  )
}

function readExpenses() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')

    if (!Array.isArray(saved)) return []

    const actualExpenses = saved.filter(
      (item) => !isDemoExpense(item)
    )

    if (actualExpenses.length !== saved.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(actualExpenses))
    }

    return actualExpenses
  } catch {
    return []
  }
}

function ExpenseManagement() {
  const { t, tv } = useLanguage()
  const { showAlert, showConfirm } = useDialog()
  const [expenses, setExpenses] = useState(readExpenses)
  
  const [markets] = useState(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem('nargis-mess-market-v1') || '[]'
      )
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  })

  const marketExpenses = useMemo(() => markets.map((market) => ({
    id: `market-${market.id}`,
    marketRecord: true,
    title: market.title || t('expense.marketDefaultTitle'),
    category: 'বাজার',
    amount: Number(market.amount || 0),
    date: market.date || '',
    note: [
      market.shop ? `${t('expense.noteShop')}: ${market.shop}` : '',
      market.buyer ? `${t('expense.noteBuyer')}: ${market.buyer}` : '',
      Array.isArray(market.items)
        ? `${t('expense.noteItems')}: ${market.items.map(item => item.name).filter(Boolean).join(', ')}`
        : '',
      market.note || '',
    ].filter(Boolean).join(' | '),
  })), [markets, t])

  const allExpenses = useMemo(
    () => [...marketExpenses, ...expenses],
    [marketExpenses, expenses]
  )
const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const emptyForm = {
    title: '',
    category: 'গ্যাস',
    amount: '',
    date: new Date().toLocaleDateString('en-CA'),
    note: '',
  }

  const [form, setForm] = useState({ ...emptyForm })

  function saveExpenses(nextExpenses) {
    setExpenses(nextExpenses)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextExpenses))
  }

  const totalExpense = allExpenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  )

  const filteredExpenses = useMemo(() => {
    return allExpenses.filter((expense) => {
      const title = (expense.title || '').toLowerCase()
      const note = (expense.note || '').toLowerCase()
      const query = search.toLowerCase()

      const matchesSearch =
        title.includes(query) || note.includes(query)

      const matchesCategory =
        categoryFilter === 'All' || expense.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [allExpenses, search, categoryFilter])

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

  function openEditForm(expense) {
    if (expense.marketRecord) {
      showAlert(t('expense.editMarketHint'))
      return
    }

    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      date: expense.date,
      note: expense.note || '',
    })
    setEditingId(expense.id)
    setShowForm(true)
  }

  function saveExpense(event) {
    event.preventDefault()

    const title = form.title.trim()
    const amount = Number(form.amount)

    if (!title) {
      showAlert(t('expense.needTitle'))
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      showAlert(t('expense.badAmount'))
      return
    }

    const newExpense = {
      id: editingId !== null ? editingId : crypto.randomUUID(),
      title,
      category: form.category,
      amount,
      date: form.date,
      note: form.note.trim(),
    }

    const nextExpenses =
      editingId !== null
        ? expenses.map((expense) =>
            expense.id === editingId ? newExpense : expense
          )
        : [newExpense, ...expenses]

    saveExpenses(nextExpenses)
    setShowForm(false)
    setEditingId(null)
    setForm({ ...emptyForm })
  }

  async function deleteExpense(expense) {
    if (expense.marketRecord) {
      showAlert(t('expense.deleteMarketHint'))
      return
    }

    if (await showConfirm(t('expense.confirmDelete', { title: expense.title }), { danger: true })) {
      saveExpenses(
        expenses.filter((item) => item.id !== expense.id)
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
          <h2>{t('expense.title')}</h2>
          <p>{t('expense.subtitle')}</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          {t('expense.add')}
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>{t('expense.total')}</span>
          <h2>৳{totalExpense.toLocaleString('en-IN')}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('expense.records')}</span>
          <h2>{allExpenses.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>{t('expense.categoryCount')}</span>
          <h2>{new Set(allExpenses.map((item) => item.category)).size}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>{editingId !== null ? t('expense.formEditTitle') : t('expense.formAddTitle')}</h3>

            <form onSubmit={saveExpense}>
              <label>{t('expense.nameLabel')}</label>
              <input
                type="text"
                value={form.title}
                onChange={(event) => updateForm('title', event.target.value)}
                placeholder={t('expense.namePlaceholder')}
                required
              />

              <label>{t('expense.category')}</label>
              <select
                value={form.category}
                onChange={(event) => updateForm('category', event.target.value)}
              >
                {(categories.includes(form.category) ? categories : [form.category, ...categories]).map((category) => (
                  <option key={category} value={category}>
                    {tv('category', category)}
                  </option>
                ))}
              </select>

              <label>{t('expense.amountLabel')}</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(event) => updateForm('amount', event.target.value)}
                placeholder={t('expense.amountPlaceholder')}
                required
              />

              <label>{t('expense.date')}</label>
              <input
                type="date"
                value={form.date}
                onChange={(event) => updateForm('date', event.target.value)}
                required
              />

              <label>{t('expense.note')}</label>
              <input
                type="text"
                value={form.note}
                onChange={(event) => updateForm('note', event.target.value)}
                placeholder={t('expense.notePlaceholder')}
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
            placeholder={t('expense.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className="resident-filter"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="All">{t('expense.allCategories')}</option>
            {[legacyCategory, ...categories].map((category) => (
              <option key={category} value={category}>
                {tv('category', category)}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('expense.date')}</th>
                <th>{t('expense.nameLabel')}</th>
                <th>{t('expense.category')}</th>
                <th>{t('expense.colAmount')}</th>
                <th>{t('expense.note')}</th>
                <th>{t('common.action')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredExpenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.date}</td>
                  <td><strong>{expense.title}</strong></td>
                  <td>{tv('category', expense.category)}</td>
                  <td>৳{Number(expense.amount).toLocaleString('en-IN')}</td>
                  <td>{expense.note || '-'}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(expense)}>
                        {t('common.edit')}
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteExpense(expense)}
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan="6">{t('expense.empty')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>{t('expense.showing', { count: filteredExpenses.length })}</p>
      </div>
    </div>
  )
}

export default ExpenseManagement
