
import { useEffect, useMemo, useState } from 'react'
import './App.css'

import { useMessData } from './store/messData.js'
import ResidentManagement from './pages/ResidentManagement.jsx'
import DepositManagement from './pages/DepositManagement.jsx'
import BatchManagement from './pages/BatchManagement.jsx'
import ExpenseManagement from './pages/ExpenseManagement.jsx'
import ReportManagement from './pages/ReportManagement.jsx'
import MarketManagement from './pages/MarketManagement.jsx'

const menuItems = [
  { icon: '▦', label: 'ড্যাশবোর্ড' },
  { icon: '👥', label: 'Resident Management' },
  { icon: '▣', label: 'Batch Management' },
  { icon: '৳', label: 'জমা ব্যবস্থাপনা' },
  { icon: '↗', label: 'খরচ ব্যবস্থাপনা' },
  { icon: '🍽', label: 'মেস ম্যানেজার' },
  { icon: '▤', label: 'রিপোর্ট' },
  { icon: '⚙', label: 'সেটিংস' },
  { icon: '🛒', label: 'বাজার ও রসিদ' },
]

const STORAGE_KEYS = {
  deposits: 'nargis-mess-deposits-v1',
  expenses: 'nargis-mess-expenses-v1',
  markets: 'nargis-mess-market-v1',
}

function readStorage(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function money(amount) {
  return `৳ ${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

function getCurrentMonth() {
  return new Date().toLocaleDateString('en-CA').slice(0, 7)
}

function Dashboard({ isEnglish, changePage, residents }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth())
  const [deposits, setDeposits] = useState(() =>
    readStorage(STORAGE_KEYS.deposits)
  )
  const [expenses, setExpenses] = useState(() =>
    readStorage(STORAGE_KEYS.expenses)
  )
  const [markets, setMarkets] = useState(() =>
    readStorage(STORAGE_KEYS.markets)
  )

  useEffect(() => {
    function refreshData() {
      setDeposits(readStorage(STORAGE_KEYS.deposits))
      setExpenses(readStorage(STORAGE_KEYS.expenses))
      setMarkets(readStorage(STORAGE_KEYS.markets))
    }

    window.addEventListener('storage', refreshData)
    window.addEventListener('focus', refreshData)

    return () => {
      window.removeEventListener('storage', refreshData)
      window.removeEventListener('focus', refreshData)
    }
  }, [])

  const monthDeposits = useMemo(
    () => deposits.filter(item => (item.date || '').startsWith(selectedMonth)),
    [deposits, selectedMonth]
  )

  const monthExpenses = useMemo(
    () => expenses.filter(item => (item.date || '').startsWith(selectedMonth)),
    [expenses, selectedMonth]
  )

  const monthMarkets = useMemo(
    () => markets.filter(item => (item.date || '').startsWith(selectedMonth)),
    [markets, selectedMonth]
  )

  const totalDeposit = monthDeposits.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const totalExpense = monthExpenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const totalMarket = monthMarkets.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const totalCost = totalExpense + totalMarket
  const balance = totalDeposit - totalCost

  const activeResidents = residents.filter(
    item => item.status === 'Active'
  )

  const seniorResidents = activeResidents.filter(
    item => item.batch === 'Senior Group'
  )

  const juniorResidents = activeResidents.filter(
    item => item.batch === 'Junior Group'
  )

  const recentActivities = useMemo(() => {
    const depositItems = monthDeposits.map(item => ({
      id: `deposit-${item.id}`,
      type: 'জমা',
      title: item.name || 'অজানা সদস্য',
      detail: item.batch || '',
      date: item.date,
      amount: Number(item.amount || 0),
      positive: true,
    }))

    const expenseItems = monthExpenses.map(item => ({
      id: `expense-${item.id}`,
      type: 'খরচ',
      title: item.title || 'খরচ',
      detail: item.category || item.note || '',
      date: item.date,
      amount: Number(item.amount || 0),
      positive: false,
    }))

    const marketItems = monthMarkets.map(item => ({
      id: `market-${item.id}`,
      type: 'বাজার',
      title: item.title || 'বাজার',
      detail: item.shop || 'বাজারের হিসাব',
      date: item.date,
      amount: Number(item.amount || 0),
      positive: false,
    }))

    return [...depositItems, ...expenseItems, ...marketItems]
      .sort((a, b) => {
        return new Date(b.date || 0) - new Date(a.date || 0)
      })
      .slice(0, 8)
  }, [monthDeposits, monthExpenses, monthMarkets])

  const monthName = new Date(`${selectedMonth}-01T00:00:00`)
    .toLocaleDateString(isEnglish ? 'en-US' : 'bn-BD', {
      month: 'long',
      year: 'numeric',
    })

  return (
    <div className="dashboard-page">

      <section className="welcome-section">
        <div>
          <div className="welcome-title">
            {isEnglish ? 'Welcome back!' : 'স্বাগতম!'}
          </div>
          <div className="welcome-text">
            {isEnglish
              ? 'Here is your mess financial overview.'
              : 'মেসের সদস্য ও আর্থিক হিসাব এক নজরে দেখে নিন।'}
          </div>
        </div>

        <button
          className="primary-button"
          onClick={() => changePage('জমা ব্যবস্থাপনা')}
        >
          + {isEnglish ? 'Add Deposit' : 'নতুন জমা'}
        </button>
      </section>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">
            {isEnglish ? 'Select Month' : 'মাস অনুযায়ী হিসাব'}
          </div>

          <strong>{monthName}</strong>
        </div>

        <input
          type="month"
          value={selectedMonth}
          onChange={event => setSelectedMonth(event.target.value)}
          style={{
            padding: '10px 14px',
            border: '1px solid #dfe4ec',
            borderRadius: 8,
            maxWidth: 220,
            width: '100%',
          }}
        />
      </section>

      <section className="stats-grid">

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">
              {isEnglish ? 'Total Residents' : 'মোট Resident'}
            </span>
            <span className="stat-icon" style={{ background: '#eaf2ff' }}>
              👥
            </span>
          </div>
          <div className="stat-value">{residents.length}</div>
          <div className="stat-note">
            {isEnglish
              ? `${activeResidents.length} active members`
              : `সক্রিয় ${activeResidents.length} জন`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">
              {isEnglish ? 'Total Deposit' : 'মোট জমা'}
            </span>
            <span className="stat-icon" style={{ background: '#e8f8f0' }}>
              ↓
            </span>
          </div>
          <div className="stat-value">{money(totalDeposit)}</div>
          <div className="stat-note">
            {monthDeposits.length}টি জমার রেকর্ড
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">
              {isEnglish ? 'Total Expense' : 'মোট খরচ'}
            </span>
            <span className="stat-icon" style={{ background: '#fff0ed' }}>
              ↗
            </span>
          </div>
          <div className="stat-value">{money(totalCost)}</div>
          <div className="stat-note">
            সাধারণ খরচ ও বাজার মিলিয়ে
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">
              {isEnglish ? 'Current Balance' : 'বর্তমান ব্যালেন্স'}
            </span>
            <span className="stat-icon" style={{ background: '#f2edff' }}>
              ৳
            </span>
          </div>
          <div
            className="stat-value"
            style={{ color: balance < 0 ? '#e05252' : '#159765' }}
          >
            {money(balance)}
          </div>
          <div className="stat-note">
            জমা থেকে সব খরচ বাদে
          </div>
        </div>

      </section>

      <section className="dashboard-grid">

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              {isEnglish ? 'Monthly Expense Summary' : 'মাসিক খরচের সারাংশ'}
            </div>
          </div>

          <div className="summary-list">

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#fff5df' }}>
                  🛒
                </div>
                <div>
                  <div className="summary-name">বাজারের খরচ</div>
                  <div className="summary-date">
                    {monthMarkets.length}টি বাজারের হিসাব
                  </div>
                </div>
              </div>
              <div className="summary-amount">{money(totalMarket)}</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#fff0ed' }}>
                  ↗
                </div>
                <div>
                  <div className="summary-name">সাধারণ খরচ</div>
                  <div className="summary-date">
                    {monthExpenses.length}টি খরচের রেকর্ড
                  </div>
                </div>
              </div>
              <div className="summary-amount">{money(totalExpense)}</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#e8f8f0' }}>
                  ↓
                </div>
                <div>
                  <div className="summary-name">মোট জমা</div>
                  <div className="summary-date">
                    {monthDeposits.length}টি জমার রেকর্ড
                  </div>
                </div>
              </div>
              <div className="summary-amount positive">
                {money(totalDeposit)}
              </div>
            </div>

          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              {isEnglish ? 'Resident Overview' : 'সদস্যদের বিবরণ'}
            </div>
            <button
              className="panel-link"
              onClick={() => changePage('Resident Management')}
            >
              সব দেখুন →
            </button>
          </div>

          <div className="summary-list">

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#f2edff' }}>
                  ⭐
                </div>
                <div>
                  <div className="summary-name">Senior Group</div>
                  <div className="summary-date">সক্রিয় সদস্য</div>
                </div>
              </div>
              <div className="summary-amount">{seniorResidents.length} জন</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#eaf2ff' }}>
                  👥
                </div>
                <div>
                  <div className="summary-name">Junior Group</div>
                  <div className="summary-date">সক্রিয় সদস্য</div>
                </div>
              </div>
              <div className="summary-amount">{juniorResidents.length} জন</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#e8f8f0' }}>
                  ✓
                </div>
                <div>
                  <div className="summary-name">Active Residents</div>
                  <div className="summary-date">বর্তমানে সক্রিয়</div>
                </div>
              </div>
              <div className="summary-amount">{activeResidents.length} জন</div>
            </div>

          </div>
        </div>

      </section>

      <section className="panel activity-panel">
        <div className="panel-header">
          <div className="panel-title">
            {isEnglish ? 'Recent Activities' : 'সাম্প্রতিক কার্যক্রম'}
          </div>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>ধরন</th>
                <th>বিবরণ</th>
                <th>তারিখ</th>
                <th>পরিমাণ</th>
              </tr>
            </thead>

            <tbody>
              {recentActivities.map(item => (
                <tr key={item.id}>
                  <td>
                    <span
                      className={`status-badge ${
                        item.positive ? 'status-paid' : ''
                      }`}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td>
                    <strong>{item.title}</strong>
                    {item.detail && <small>{item.detail}</small>}
                  </td>
                  <td>{item.date}</td>
                  <td className={item.positive ? 'positive' : 'negative'}>
                    {item.positive ? '+' : '-'}{money(item.amount)}
                  </td>
                </tr>
              ))}

              {recentActivities.length === 0 && (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: 25 }}>
                    এই মাসে কোনো কার্যক্রমের রেকর্ড নেই।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">Quick Actions</div>
        </div>

        <div className="quick-actions">
          <button
            className="quick-action"
            onClick={() => changePage('জমা ব্যবস্থাপনা')}
          >
            <span className="quick-icon" style={{ background: '#e8f8f0' }}>
              ＋
            </span>
            নতুন জমা যোগ করুন
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('খরচ ব্যবস্থাপনা')}
          >
            <span className="quick-icon" style={{ background: '#fff0ed' }}>
              ↗
            </span>
            নতুন খরচ যোগ করুন
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('Resident Management')}
          >
            <span className="quick-icon" style={{ background: '#eaf2ff' }}>
              👤
            </span>
            Resident যোগ করুন
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('বাজার ও রসিদ')}
          >
            <span className="quick-icon" style={{ background: '#fff5df' }}>
              🛒
            </span>
            বাজার যোগ করুন
          </button>
        </div>
      </section>

      <div
        style={{
          textAlign: 'center',
          color: '#98a2b3',
          fontSize: 11,
          padding: '22px 0',
        }}
      >
        Nargis Mess Manager · Dashboard
      </div>

    </div>
  )
}

function App() {
  const [activePage, setActivePage] = useState('ড্যাশবোর্ড')
  const [language, setLanguage] = useState('বাংলা')
  const [data] = useMessData()

  const isEnglish = language === 'English'
  const title = isEnglish
    ? activePage === 'ড্যাশবোর্ড'
      ? 'Dashboard'
      : activePage
    : activePage

  const subtitle = isEnglish
    ? 'Overview of your mess activities'
    : 'মেসের সকল কার্যক্রমের সংক্ষিপ্ত বিবরণ'

  function changePage(label) {
    setActivePage(label)
  }

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">N</div>
          <div>
            <div className="brand-name">Nargis Mess</div>
            <div className="brand-subtitle">Management System</div>
          </div>
        </div>

        <div className="nav-label">MAIN MENU</div>

        <nav className="nav-menu">
          {menuItems.map(item => (
            <button
              className={`nav-item ${
                activePage === item.label ? 'active' : ''
              }`}
              key={item.label}
              onClick={() => changePage(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          Nargis Mess Manager<br />
          Version 1.0
        </div>
      </aside>

      <main className="main-area">

        <header className="topbar">
          <div>
            <div className="page-heading">{title}</div>
            <div className="page-subheading">{subtitle}</div>
          </div>

          <div className="topbar-actions">
            <button
              className="language-button"
              onClick={() => setLanguage(isEnglish ? 'বাংলা' : 'English')}
            >
              {isEnglish ? 'বাংলা' : 'English'}
            </button>
            <div className="profile-avatar">A</div>
          </div>
        </header>

        <div className="page-content">

          {activePage === 'Resident Management' ? (
            <ResidentManagement />
          ) : activePage === 'Batch Management' ? (
            <BatchManagement />
          ) : activePage === 'জমা ব্যবস্থাপনা' ? (
            <DepositManagement />
          ) : activePage === 'খরচ ব্যবস্থাপনা' ? (
            <ExpenseManagement />
          ) : activePage === 'বাজার ও রসিদ' ? (
            <MarketManagement />
          ) : activePage === 'রিপোর্ট' ? (
            <ReportManagement />
          ) : activePage === 'ড্যাশবোর্ড' ? (
            <Dashboard
              isEnglish={isEnglish}
              changePage={changePage}
              residents={data.residents || []}
            />
          ) : (
            <div className="panel">
              <h2>{activePage}</h2>
              <p>এই বিভাগটি পরবর্তী ধাপে তৈরি করা হবে।</p>
            </div>
          )}

        </div>
      </main>

      <nav className="mobile-nav">
        {menuItems.slice(0, 5).map(item => (
          <button
            className={`nav-item ${
              activePage === item.label ? 'active' : ''
            }`}
            key={item.label}
            onClick={() => changePage(item.label)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>
              {item.label === 'ড্যাশবোর্ড' ? 'Home' : item.label}
            </span>
          </button>
        ))}
      </nav>

    </div>
  )
}

export default App
