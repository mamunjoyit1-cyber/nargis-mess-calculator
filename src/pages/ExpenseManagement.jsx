
import { useMemo, useRef, useState } from 'react'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError, Req } from '../components/FormBits.jsx'
import { todayDhaka } from '../utils/dhaka.js'
import { unitRate, cleanRate } from '../utils/priceMemory.js'

const STORAGE_KEY = 'nargis-mess-expenses-v1'
// Names to pick from (saved edits) and default names the owner removed.
const ITEM_KEY = 'nargis-mess-expense-items-v1'
const REMOVED_KEY = 'nargis-mess-expense-items-removed-v1'

// Units for the optional "quantity / price per unit" part of an expense.
const QTY_UNITS = ['কেজি', 'গ্রাম', 'লিটার', 'পিস', 'টি', 'ডজন', 'বোতল', 'প্যাকেট', 'বস্তা', 'ট্রিপ']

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

// Starting list of regular expenses. Ids are index based: only ever add NEW names at the END.
const DEFAULT_EXPENSE_NAMES = [
  ['বিদ্যুৎ বিল', 'বিদ্যুৎ'],
  ['পানির বিল', 'পানি'],
  ['বাড়ি ভাড়া', 'বাড়ি ভাড়া'],
  ['বাবুর্চির বেতন', 'অন্যান্য'],
  ['বুয়া / পরিচ্ছন্নকর্মীর বেতন', 'অন্যান্য'],
  ['গার্ড / দারোয়ানের বেতন', 'অন্যান্য'],
  ['গ্যাস বিল', 'গ্যাস'],
  ['যাতায়াত / রিকশা ভাড়া', 'পরিবহন'],
  ['মালামাল আনা-নেওয়ার ভাড়া', 'পরিবহন'],
  ['বৈদ্যুতিক মেরামত', 'রক্ষণাবেক্ষণ'],
  ['পানির লাইন / কল / ট্যাংক মেরামত', 'রক্ষণাবেক্ষণ'],
  ['মোটর / পাম্প মেরামত', 'রক্ষণাবেক্ষণ'],
  ['চুলা ও রান্নার সরঞ্জাম মেরামত', 'রক্ষণাবেক্ষণ'],
  ['পানির ফিল্টার পরিষ্কার / বদল', 'রক্ষণাবেক্ষণ'],
  ['ইন্টারনেট বিল', 'অন্যান্য'],
  ['মোবাইল রিচার্জ', 'অন্যান্য'],
  ['ছাপা-কাগজ-স্টেশনারি', 'অন্যান্য'],
  ['ওষুধ / প্রাথমিক চিকিৎসা', 'অন্যান্য'],
  ['বিশেষ খাবার বা অনুষ্ঠান', 'অন্যান্য'],
  ['বাসনপত্র ও সরঞ্জাম কেনা', 'অন্যান্য'],
  ['অন্যান্য খরচ', 'অন্যান্য'],
].map(([name, category], index) => ({ id: `exp-default-${index}`, name, category }))

const nameKey = (name) => String(name || '').trim().toLowerCase()

function readJsonList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function loadExpenseItems() {
  const removed = readJsonList(REMOVED_KEY)
  const byName = new Map()
  DEFAULT_EXPENSE_NAMES.forEach((item) => {
    if (!removed.includes(nameKey(item.name))) byName.set(nameKey(item.name), item)
  })
  readJsonList(ITEM_KEY).forEach((item) => {
    const key = nameKey(item?.name)
    if (key) byName.set(key, { ...byName.get(key), ...item })
  })
  return Array.from(byName.values())
}

// price of one unit for a saved expense: the typed rate, else amount / quantity
function expenseRate(expense) {
  const typed = cleanRate(expense.rate)
  return typed !== undefined ? typed : unitRate(expense.quantity, expense.amount)
}

function previousMonthOf(dateText) {
  const [year, month] = String(dateText || '').slice(0, 7).split('-').map(Number)
  if (!year || !month) return ''
  const d = new Date(year, month - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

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
  const { showAlert, showConfirm, showPrompt } = useDialog()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const formRef = useRef(null)
  const [expenses, setExpenses] = useState(readExpenses)
  const [items, setItems] = useState(loadExpenseItems)
  const [itemSearch, setItemSearch] = useState('')
  const [showAllNames, setShowAllNames] = useState(false)
  const [newNameOpen, setNewNameOpen] = useState(false)
  const [newName, setNewName] = useState('')
  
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
    date: todayDhaka(),
    note: '',
    quantity: '',
    unit: 'কেজি',
    rate: '',
  }
  const [showQty, setShowQty] = useState(false)

  const [form, setForm] = useState({ ...emptyForm })

  function saveExpenses(nextExpenses) {
    setExpenses(nextExpenses)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextExpenses))
  }

  function saveItems(next) {
    setItems(next)
    localStorage.setItem(ITEM_KEY, JSON.stringify(next))
  }

  const chosenItem = items.find((item) => nameKey(item.name) === nameKey(form.title))

  function pickItem(item) {
    setForm((previous) => ({ ...previous, title: item.name, category: item.category || previous.category }))
    clear('title')
  }

  // Names bought most often (counted in the saved records), topped up with the first names of the list.
  const quickItems = useMemo(() => {
    const counts = {}
    expenses.forEach((expense) => {
      const key = nameKey(expense.title)
      if (key) counts[key] = (counts[key] || 0) + 1
    })
    const popular = items
      .filter((item) => counts[nameKey(item.name)])
      .sort((a, b) => counts[nameKey(b.name)] - counts[nameKey(a.name)])
      .slice(0, 8)
    const rest = items.filter((item) => !popular.includes(item)).slice(0, Math.max(0, 8 - popular.length))
    return [...popular, ...rest]
  }, [expenses, items])

  // Last month's regular expenses (one chip per name, the latest one): tap = name, category and amount are filled.
  const lastMonthExpenses = useMemo(() => {
    const prev = previousMonthOf(form.date)
    if (!prev) return []
    const byTitle = new Map()
    expenses
      .filter((expense) => String(expense.date || '').startsWith(prev))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .forEach((expense) => byTitle.set(nameKey(expense.title), expense))
    return Array.from(byTitle.values())
  }, [expenses, form.date])

  const shownItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    return items.filter(
      (item) => !q || `${item.name} ${tv('expenseItem', item.name)}`.toLowerCase().includes(q)
    )
  }, [items, itemSearch, tv])

  function addNewName() {
    const name = newName.trim()
    if (!name) {
      fail({ newName: t('form.required') })
      return
    }
    if (items.some((item) => nameKey(item.name) === nameKey(name))) {
      fail({ newName: t('expense.nameExists') })
      return
    }
    const item = { id: `exp-${Date.now()}`, name, category: form.category }
    saveItems([...items, item])
    localStorage.setItem(
      REMOVED_KEY,
      JSON.stringify(readJsonList(REMOVED_KEY).filter((key) => key !== nameKey(name)))
    )
    pickItem(item)
    setNewName('')
    setNewNameOpen(false)
    reset()
  }

  async function renameChosen() {
    if (!chosenItem) return
    const name = ((await showPrompt(t('expense.promptRename'), chosenItem.name)) || '').trim()
    if (!name || name === chosenItem.name) return
    if (items.some((item) => item.id !== chosenItem.id && nameKey(item.name) === nameKey(name))) {
      showAlert(t('expense.nameExists'))
      return
    }
    // a renamed default is saved as an edited copy; the old default name is hidden so it does not come back
    if (chosenItem.id.startsWith('exp-default-')) {
      const removed = readJsonList(REMOVED_KEY)
      localStorage.setItem(REMOVED_KEY, JSON.stringify([...new Set([...removed, nameKey(chosenItem.name)])]))
    }
    saveItems(items.map((item) => (item.id === chosenItem.id ? { ...item, id: item.id, name } : item)))
    setForm((previous) => ({ ...previous, title: name }))
  }

  async function removeChosen() {
    if (!chosenItem) return
    if (!(await showConfirm(t('expense.confirmDeleteName', { name: chosenItem.name }), { danger: true }))) return
    const removed = readJsonList(REMOVED_KEY)
    localStorage.setItem(REMOVED_KEY, JSON.stringify([...new Set([...removed, nameKey(chosenItem.name)])]))
    saveItems(items.filter((item) => item.id !== chosenItem.id))
    setForm((previous) => ({ ...previous, title: '' }))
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
    setShowQty(false)
    setEditingId(null)
    reset()
    setShowForm(true)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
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
      quantity: expense.quantity ? String(expense.quantity) : '',
      unit: expense.unit || 'কেজি',
      rate: expense.rate !== undefined && expense.rate !== null ? String(expense.rate) : '',
    })
    setShowQty(Boolean(expense.quantity))
    setEditingId(expense.id)
    reset()
    setShowForm(true)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  function saveExpense(event) {
    event.preventDefault()

    const title = form.title.trim()
    const amount = Number(form.amount)

    // checked in the order the fields appear: the first wrong one is scrolled to
    if (
      fail({
        title: !title && t('expense.needTitleRed'),
        amount: (!Number.isFinite(amount) || amount <= 0) && t('form.positive'),
        quantity: showQty && form.quantity !== '' && !(Number(form.quantity) > 0) && t('expense.qtyPositive'),
        date: !form.date && t('form.pickDate'),
      })
    ) {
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
    // optional: how much was bought and the price of one unit (the total amount is never changed by this)
    if (showQty && Number(form.quantity) > 0) {
      newExpense.quantity = Number(form.quantity)
      newExpense.unit = form.unit
      const typed = cleanRate(form.rate)
      if (typed !== undefined) newExpense.rate = typed
    }

    const nextExpenses =
      editingId !== null
        ? expenses.map((expense) =>
            expense.id === editingId ? newExpense : expense
          )
        : [newExpense, ...expenses]

    saveExpenses(nextExpenses)
    setShowForm(false)
    setShowQty(false)
    setEditingId(null)
    setForm({ ...emptyForm })
    reset()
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
    setShowQty(false)
    setEditingId(null)
    setForm({ ...emptyForm })
    reset()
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
        <div className="resident-panel" ref={formRef}>
          <h2>{editingId !== null ? t('expense.formEditTitle') : t('expense.formAddTitle')}</h2>

          <form onSubmit={saveExpense} noValidate>
            <div className="mk-step" {...(errors.title ? { 'data-error': 'true', className: 'mk-step field-error-box' } : {})}>
              <div className="mk-step-title"><span className="mk-num">1</span>{t('expense.step1')}<Req /></div>

              {lastMonthExpenses.length > 0 && editingId === null && (
                <>
                  <div className="mk-quick-label">{t('expense.fromLastMonth')}</div>
                  <div className="mk-chips mk-chips-scroll">
                    {lastMonthExpenses.map((expense) => (
                      <button
                        key={expense.id}
                        type="button"
                        className="mk-chip"
                        onClick={() => {
                          setForm((previous) => ({
                            ...previous,
                            title: expense.title,
                            category: expense.category,
                            amount: String(expense.amount),
                          }))
                          clear('title')
                          clear('amount')
                        }}
                      >
                        {tv('expenseItem', expense.title)} · ৳{Number(expense.amount).toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="mk-quick-label">{t('expense.frequent')}</div>
              <div className="mk-chips mk-chips-scroll">
                {quickItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mk-chip${nameKey(form.title) === nameKey(item.name) ? ' on' : ''}`}
                    onClick={() => pickItem(item)}
                  >
                    {tv('expenseItem', item.name)}
                  </button>
                ))}
              </div>

              <button type="button" className="mk-toggle" onClick={() => setShowAllNames((value) => !value)}>
                {showAllNames || itemSearch.trim() ? t('expense.hideAll') : t('expense.showAll')}
              </button>
              <input
                className="mk-input"
                value={itemSearch}
                onChange={(event) => setItemSearch(event.target.value)}
                placeholder={t('expense.searchName')}
              />
              {(showAllNames || itemSearch.trim() !== '') && (
                <div className="mk-grid">
                  {shownItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`mk-chip${nameKey(form.title) === nameKey(item.name) ? ' on' : ''}`}
                      onClick={() => pickItem(item)}
                    >
                      {tv('expenseItem', item.name)}
                    </button>
                  ))}
                  {shownItems.length === 0 && <span className="dash-muted">{t('expense.noMatch')}</span>}
                </div>
              )}

              <label className="mk-field">
                {t('expense.nameLabel')}<Req />
                <input
                  {...mark('title')}
                  type="text"
                  value={form.title}
                  onChange={(event) => {
                    updateForm('title', event.target.value)
                    clear('title')
                  }}
                  placeholder={t('expense.namePlaceholder')}
                />
              </label>
              <FieldError message={errors.title} />

              {chosenItem && (
                <div className="resident-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="text-button" onClick={renameChosen}>{t('expense.renameName')}</button>
                  <button type="button" className="text-button" onClick={removeChosen}>{t('expense.deleteName')}</button>
                </div>
              )}

              <button type="button" className="mk-add-item" onClick={() => setNewNameOpen((value) => !value)}>
                {t('expense.newName')}
              </button>
              {newNameOpen && (
                <div className="resident-actions" style={{ marginTop: 8 }}>
                  <input
                    {...mark('newName')}
                    value={newName}
                    onChange={(event) => {
                      setNewName(event.target.value)
                      clear('newName')
                    }}
                    placeholder={t('expense.newNamePlaceholder')}
                  />
                  <button type="button" className="text-button" onClick={addNewName}>{t('expense.addNameBtn')}</button>
                  <FieldError message={errors.newName} />
                </div>
              )}

              <label className="mk-field">
                {t('expense.category')}
                <select value={form.category} onChange={(event) => updateForm('category', event.target.value)}>
                  {(categories.includes(form.category) ? categories : [form.category, ...categories]).map((category) => (
                    <option key={category} value={category}>{tv('category', category)}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">2</span>{t('expense.step2')}<Req /></div>
              <label className="mk-field">
                {t('expense.amountLabel')}
                <input
                  {...mark('amount')}
                  type="number"
                  min="1"
                  step="0.01"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(event) => {
                    updateForm('amount', event.target.value)
                    clear('amount')
                  }}
                  placeholder={t('expense.amountPlaceholder')}
                />
              </label>
              <FieldError message={errors.amount} />
              <button type="button" className="mk-add-item" id="exp-qty-toggle" onClick={() => setShowQty((value) => !value)}>
                {showQty ? t('expense.qtyHide') : t('expense.qtyShow')}
              </button>
              {showQty && (
                <div className="exp-qty">
                  <input
                    {...mark('quantity', 'mk-input')}
                    id="exp-qty-input"
                    type="number"
                    min="0.001"
                    step="any"
                    inputMode="decimal"
                    value={form.quantity}
                    onChange={(event) => {
                      updateForm('quantity', event.target.value)
                      clear('quantity')
                    }}
                    placeholder={t('market.quantityPlaceholder')}
                  />
                  <FieldError message={errors.quantity} />
                  <div className="mk-chips mk-chips-scroll" style={{ marginTop: 10 }}>
                    {QTY_UNITS.map((unit) => (
                      <button key={unit} type="button" className={`mk-chip${form.unit === unit ? ' on' : ''}`} onClick={() => updateForm('unit', unit)}>
                        {tv('unit', unit)}
                      </button>
                    ))}
                  </div>
                  <div className="mk-rate">
                    <label htmlFor="exp-rate-input">{t('market.ratePer', { unit: tv('unit', form.unit) })}</label>
                    <input
                      id="exp-rate-input"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={form.rate}
                      onChange={(event) => updateForm('rate', event.target.value)}
                      placeholder={unitRate(form.quantity, form.amount) === null ? '—' : String(unitRate(form.quantity, form.amount))}
                    />
                  </div>
                  <small className="dash-muted">{t('market.rateHint')}</small>
                </div>
              )}
            </div>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">3</span>{t('expense.step3')}</div>
              <label className="mk-field">
                {t('expense.date')}<Req />
                <input
                  {...mark('date')}
                  type="date"
                  value={form.date}
                  onChange={(event) => {
                    updateForm('date', event.target.value)
                    clear('date')
                  }}
                />
              </label>
              <FieldError message={errors.date} />
              <label className="mk-field">
                {t('expense.note')}
                <input
                  type="text"
                  value={form.note}
                  onChange={(event) => updateForm('note', event.target.value)}
                  placeholder={t('expense.notePlaceholder')}
                />
              </label>
            </div>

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
                  <td>{expense.quantity ? <div><small>{expense.quantity} {tv('unit', expense.unit)}{expenseRate(expense) !== null ? ` · ৳${expenseRate(expense).toLocaleString('en-IN')}/${tv('unit', expense.unit)}` : ''}</small></div> : null}{expense.note || (expense.quantity ? '' : '-')}</td>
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
