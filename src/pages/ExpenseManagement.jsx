
import { useMemo, useState } from 'react'

const STORAGE_KEY = 'nargis-mess-expenses-v1'

const categories = [
  'বাজার',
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
  const [expenses, setExpenses] = useState(readExpenses)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const emptyForm = {
    title: '',
    category: 'বাজার',
    amount: '',
    date: new Date().toLocaleDateString('en-CA'),
    note: '',
  }

  const [form, setForm] = useState({ ...emptyForm })

  function saveExpenses(nextExpenses) {
    setExpenses(nextExpenses)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextExpenses))
  }

  const totalExpense = expenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  )

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const title = (expense.title || '').toLowerCase()
      const note = (expense.note || '').toLowerCase()
      const query = search.toLowerCase()

      const matchesSearch =
        title.includes(query) || note.includes(query)

      const matchesCategory =
        categoryFilter === 'All' || expense.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [expenses, search, categoryFilter])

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
      alert('খরচের নাম লিখুন।')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      alert('সঠিক খরচের পরিমাণ লিখুন।')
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

  function deleteExpense(expense) {
    if (window.confirm(`${expense.title} খরচের রেকর্ড Delete করবেন?`)) {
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
          <h2>খরচ ব্যবস্থাপনা</h2>
          <p>মেসের সকল খরচের হিসাব পরিচালনা করুন</p>
        </div>

        <button className="primary-button" onClick={openAddForm}>
          + নতুন খরচ
        </button>
      </div>

      <div className="resident-stats">
        <div className="resident-stat-card">
          <span>মোট খরচ</span>
          <h2>৳{totalExpense.toLocaleString('en-IN')}</h2>
        </div>

        <div className="resident-stat-card">
          <span>মোট রেকর্ড</span>
          <h2>{expenses.length}</h2>
        </div>

        <div className="resident-stat-card">
          <span>Category</span>
          <h2>{new Set(expenses.map((item) => item.category)).size}</h2>
        </div>
      </div>

      {showForm && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal">
            <h3>{editingId !== null ? 'খরচ Edit করুন' : 'নতুন খরচ যোগ করুন'}</h3>

            <form onSubmit={saveExpense}>
              <label>খরচের নাম</label>
              <input
                type="text"
                value={form.title}
                onChange={(event) => updateForm('title', event.target.value)}
                placeholder="যেমন: বাজার খরচ"
                required
              />

              <label>Category</label>
              <select
                value={form.category}
                onChange={(event) => updateForm('category', event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label>পরিমাণ (৳)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.amount}
                onChange={(event) => updateForm('amount', event.target.value)}
                placeholder="খরচের পরিমাণ লিখুন"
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
                placeholder="খরচের বিস্তারিত"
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
            placeholder="খরচের নাম দিয়ে খুঁজুন..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className="resident-filter"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="All">সব Category</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>তারিখ</th>
                <th>খরচের নাম</th>
                <th>Category</th>
                <th>পরিমাণ</th>
                <th>বিবরণ</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredExpenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.date}</td>
                  <td><strong>{expense.title}</strong></td>
                  <td>{expense.category}</td>
                  <td>৳{Number(expense.amount).toLocaleString('en-IN')}</td>
                  <td>{expense.note || '-'}</td>
                  <td>
                    <div className="resident-actions">
                      <button onClick={() => openEditForm(expense)}>
                        Edit
                      </button>
                      <button
                        className="delete-action"
                        onClick={() => deleteExpense(expense)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan="6">কোনো খরচের রেকর্ড পাওয়া যায়নি।</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p>মোট {filteredExpenses.length}টি খরচের রেকর্ড দেখানো হচ্ছে।</p>
      </div>
    </div>
  )
}

export default ExpenseManagement
