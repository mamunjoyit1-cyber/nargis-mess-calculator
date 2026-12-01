
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import './App.css'

import CloudChip from './cloud/CloudChip.jsx'
import UserMenu from './cloud/UserMenu.jsx'
import NoticeBoard from './components/NoticeBoard.jsx'
import { useAuth } from './cloud/hooks.js'
import { useMessData } from './store/messData.js'
import ResidentManagement from './pages/ResidentManagement.jsx'
import DepositManagement from './pages/DepositManagement.jsx'
import BatchManagement from './pages/BatchManagement.jsx'
import ExpenseManagement from './pages/ExpenseManagement.jsx'
// The Reports page brings the heavy Excel/PDF libraries, so it loads only when opened.
const ReportManagement = lazy(() => import('./pages/ReportManagement.jsx'))
const CollectionReport = lazy(() => import('./pages/CollectionReport.jsx'))
const HelpPage = lazy(() => import('./pages/HelpPage.jsx'))
const MonthlyStatement = lazy(() => import('./pages/MonthlyStatement.jsx'))
import MarketManagement from './pages/MarketManagement.jsx'
import ResponsibilityManagement from './pages/ResponsibilityManagement.jsx'
import CollectionEasy from './pages/CollectionEasy.jsx'
import SettingsManagement from './pages/SettingsManagement.jsx'
import { useLanguage } from './i18n/useLanguage.js'
import { displayMessName } from './utils/messName.js'
import { accDate } from './utils/accounting.js'
import { getMonthResponsibility, personLabel } from './utils/responsibility.js'
import NavIcon from './components/NavIcon.jsx'
import { computeCollection, computeManagerCash } from './utils/collection.js'
import { shouldRemindBackup, snoozeBackupReminder, daysSinceBackup } from './services/backupService.js'
import { monthTotals, percentChange, previousMonth, topItems } from './utils/dashboardStats.js'
import { monthDhaka } from './utils/dhaka.js'

// Order of the sidebar and the More sheet: the pages used every day come first.
// "hidden" pages are not in the menu (their code and saved data stay).
const menuItems = [
  {
    icon: 'dashboard',
    label: 'ড্যাশবোর্ড',
    short: { bn: 'হোম', en: 'Home' },
    subtitle: { bn: 'মেসের সকল কার্যক্রমের সংক্ষিপ্ত বিবরণ', en: 'Overview of your mess activities' },
  },
  {
    icon: 'collection',
    label: 'কালেকশন',
    short: { bn: 'কালেকশন', en: 'Collection' },
    subtitle: { bn: 'ব্যাচ অনুযায়ী জমা, বাকি ও সিনিয়রকে দেওয়া', en: 'Collection, dues and handover by batch' },
  },
  {
    icon: 'market',
    label: 'বাজার ও রসিদ',
    short: { bn: 'বাজার', en: 'Market' },
    subtitle: { bn: 'বাজারের হিসাব ও রসিদ', en: 'Market records and receipts' },
  },
  {
    icon: 'expense',
    label: 'খরচ ব্যবস্থাপনা',
    short: { bn: 'খরচ', en: 'Expense' },
    subtitle: { bn: 'মেসের সকল খরচের হিসাব', en: 'Track all mess expenses' },
  },
  {
    icon: 'duty',
    label: 'দায়িত্ব বণ্টন',
    short: { bn: 'দায়িত্ব', en: 'Duties' },
    subtitle: { bn: 'এই মাসে কারা মেস চালাচ্ছে', en: 'Who runs the mess this month' },
  },
  {
    icon: 'batch',
    label: 'Batch Management',
    short: { bn: 'ব্যাচ', en: 'Batches' },
    subtitle: { bn: 'মেসের ব্যাচ পরিচালনা করুন', en: 'Manage mess batches' },
  },
  {
    icon: 'collreport',
    label: 'কালেকশন রিপোর্ট',
    short: { bn: 'কালেকশন রিপোর্ট', en: 'Collection Report' },
    subtitle: { bn: 'ব্যাচ অনুযায়ী জমা, বাকি ও নগদের মাসিক রিপোর্ট', en: 'Monthly collection, dues and cash report' },
  },
  {
    icon: 'report',
    label: 'মাসিক বিবরণী',
    short: { bn: 'মাসিক বিবরণী', en: 'Statement' },
    subtitle: { bn: 'মাসের আয়, খরচ, মাথাপিছু খরচ ও চার্ট', en: 'Month income, expense, cost per head and chart' },
  },
  {
    icon: 'report',
    label: 'রিপোর্ট',
    short: { bn: 'রিপোর্ট', en: 'Reports' },
    subtitle: { bn: 'মাসিক রিপোর্ট ও এক্সপোর্ট', en: 'Monthly reports and exports' },
  },
  {
    icon: 'help',
    label: 'সহায়িকা',
    short: { bn: 'সহায়িকা', en: 'Help' },
    subtitle: { bn: 'অ্যাপ ব্যবহারের সহজ নিয়ম', en: 'Simple guide to using the app' },
  },
  {
    icon: 'settings',
    label: 'সেটিংস',
    short: { bn: 'সেটিংস', en: 'Settings' },
    subtitle: { bn: 'মেসের তথ্য, ভাষা ও ব্যাকআপ', en: 'Mess info, language and backup' },
  },
  {
    icon: 'resident',
    label: 'Resident Management',
    short: { bn: 'সদস্য', en: 'Residents' },
    hidden: true, // replaced by "This month's duties"; remove this line to show it again
    subtitle: { bn: 'সদস্যদের তথ্য পরিচালনা করুন', en: 'Manage resident information' },
  },
  {
    icon: 'deposit',
    label: 'জমা ব্যবস্থাপনা',
    short: { bn: 'জমা', en: 'Deposit' },
    hidden: true, // now part of Collection; old records still count in totals
    subtitle: { bn: 'সদস্যদের জমার হিসাব', en: 'Track resident deposits' },
  },
  {
    icon: 'mess',
    label: 'মেস ম্যানেজার',
    short: { bn: 'মেস', en: 'Mess' },
    hidden: true, // page dropped for now; remove this line to show it again
    subtitle: { bn: 'মেস ম্যানেজার সংক্রান্ত তথ্য', en: 'Mess manager tools' },
  },
]

const menuTranslations = {
  'ড্যাশবোর্ড': { bn: 'ড্যাশবোর্ড', en: 'Dashboard' },
  'Resident Management': { bn: 'সদস্য ব্যবস্থাপনা', en: 'Resident Management' },
  'Batch Management': { bn: 'ব্যাচ ব্যবস্থাপনা', en: 'Batch Management' },
  'দায়িত্ব বণ্টন': { bn: 'এই মাসের দায়িত্ব', en: "This Month's Duties" },
  'কালেকশন': { bn: 'কালেকশন', en: 'Collection' },
  'জমা ব্যবস্থাপনা': { bn: 'জমা ব্যবস্থাপনা', en: 'Deposit Management' },
  'খরচ ব্যবস্থাপনা': { bn: 'খরচ ব্যবস্থাপনা', en: 'Expense Management' },
  'মেস ম্যানেজার': { bn: 'মেস ম্যানেজার', en: 'Mess Manager' },
  'রিপোর্ট': { bn: 'রিপোর্ট', en: 'Reports' },
  'কালেকশন রিপোর্ট': { bn: 'কালেকশন রিপোর্ট', en: 'Collection Report' },
  'মাসিক বিবরণী': { bn: 'মাসিক বিবরণী', en: 'Monthly Statement' },
  'সেটিংস': { bn: 'সেটিংস', en: 'Settings' },
  'সহায়িকা': { bn: 'সহায়িকা', en: 'Help' },
  'বাজার ও রসিদ': { bn: 'বাজার ও রসিদ', en: 'Market & Receipts' },
}

function getMenuLabel(label, isEnglish) {
  const translation = menuTranslations[label]
  return translation ? translation[isEnglish ? 'en' : 'bn'] : label
}

// Bottom bar on phones: Home, Collection, Market, Expense + a "More" button.
// Every other page opens from the More sheet. To change which pages sit in
// the bottom bar, edit this list of menuItems positions.
const mobilePrimaryItems = ['ড্যাশবোর্ড', 'কালেকশন', 'বাজার ও রসিদ', 'খরচ ব্যবস্থাপনা']
  .map(label => menuItems.find(item => item.label === label))
const visibleMenuItems = menuItems.filter(item => !item.hidden)
// Serial number shown before each name in the sidebar and the More sheet.
const menuNumber = item => visibleMenuItems.indexOf(item) + 1
const mobileMoreItems = visibleMenuItems.filter(
  item => !mobilePrimaryItems.includes(item)
)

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
  return monthDhaka()
}

function Dashboard({ isEnglish, changePage, data, messName }) {
  const { t, tv } = useLanguage()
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
    () => markets.filter(item => (accDate(item) || '').startsWith(selectedMonth)),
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

  const collection = useMemo(
    () => computeCollection(data, selectedMonth),
    [data, selectedMonth]
  )

  const hasAnyData =
    deposits.length + expenses.length + markets.length > 0 ||
    Object.keys(data.collections || {}).length > 0
  const [remindBackup, setRemindBackup] = useState(() => shouldRemindBackup(hasAnyData))
  const [backupDays] = useState(() => daysSinceBackup())

  const cash = useMemo(
    () => computeManagerCash(data, selectedMonth, expenses, markets),
    [data, selectedMonth, expenses, markets]
  )

  const recentActivities = useMemo(() => {
    const depositItems = monthDeposits.map(item => ({
      id: `deposit-${item.id}`,
      type: t('dash.typeDeposit'),
      title: item.name || t('dash.unknownMember'),
      detail: item.batch ? tv('group', item.batch) : '',
      date: item.date,
      amount: Number(item.amount || 0),
      positive: true,
    }))

    const expenseItems = monthExpenses.map(item => ({
      id: `expense-${item.id}`,
      type: t('dash.typeExpense'),
      title: item.title || t('dash.typeExpense'),
      detail: item.category ? tv('category', item.category) : (item.note || ''),
      date: item.date,
      amount: Number(item.amount || 0),
      positive: false,
    }))

    const marketItems = monthMarkets.map(item => ({
      id: `market-${item.id}`,
      type: t('dash.typeMarket'),
      title: item.title || t('dash.typeMarket'),
      detail: item.shop || t('dash.marketRecord'),
      date: item.date,
      amount: Number(item.amount || 0),
      positive: false,
    }))

    return [...depositItems, ...expenseItems, ...marketItems]
      .sort((a, b) => {
        return new Date(b.date || 0) - new Date(a.date || 0)
      })
      .slice(0, 8)
  }, [monthDeposits, monthExpenses, monthMarkets, t, tv])

  const monthLabel = (month) =>
    new Date(`${month}-01T00:00:00`).toLocaleDateString(isEnglish ? 'en-US' : 'bn-BD', {
      month: 'long',
      year: 'numeric',
    })
  const monthName = monthLabel(selectedMonth)
  const prevMonthKey = previousMonth(selectedMonth)

  const team = getMonthResponsibility(data, selectedMonth)
  const thisTotals = useMemo(
    () => monthTotals(selectedMonth, deposits, expenses, markets),
    [selectedMonth, deposits, expenses, markets]
  )
  const prevTotals = useMemo(
    () => monthTotals(prevMonthKey, deposits, expenses, markets),
    [prevMonthKey, deposits, expenses, markets]
  )
  const bigItems = useMemo(
    () => topItems(selectedMonth, markets),
    [selectedMonth, markets]
  )

  const compareRows = [
    { key: 'deposit', label: t('dash.totalDeposit'), now: thisTotals.deposit, prev: prevTotals.deposit, goodWhenUp: true },
    { key: 'cost', label: t('dash.totalExpense'), now: thisTotals.cost, prev: prevTotals.cost, goodWhenUp: false },
    { key: 'market', label: t('dash.marketCost'), now: thisTotals.market, prev: prevTotals.market, goodWhenUp: false },
    { key: 'general', label: t('dash.generalCost'), now: thisTotals.general, prev: prevTotals.general, goodWhenUp: false },
    { key: 'balance', label: t('dash.balance'), now: thisTotals.balance, prev: prevTotals.balance, goodWhenUp: true },
  ]
  const hasPrevData = prevTotals.records > 0

  function changeCell(row) {
    if (!hasPrevData) return <span className="dash-muted">—</span>
    const pct = percentChange(row.now, row.prev)
    if (row.now === row.prev) return <span className="dash-muted">0%</span>
    const up = row.now > row.prev
    const good = up === row.goodWhenUp
    const text = pct === null ? '' : ` ${Math.abs(pct).toFixed(0)}%`
    return (
      <span className={good ? 'dash-good' : 'dash-bad'}>
        {up ? '▲' : '▼'}{text}
      </span>
    )
  }

  const itemStatusText = {
    new: t('dash.itemNew'),
    up: t('dash.itemUp'),
    down: t('dash.itemDown'),
    same: t('dash.itemSame'),
    unit: t('dash.itemUnit'),
  }

  return (
    <div className="dashboard-page">

      <NoticeBoard />

      {remindBackup && (
        <section className="backup-reminder" role="alert">
          <div>
            <strong>{t('dash.backupTitle')}</strong>
            <div>
              {backupDays === null
                ? t('dash.backupNever')
                : t('dash.backupOld', { days: backupDays })}
            </div>
          </div>
          <div className="backup-reminder-actions">
            <button type="button" className="primary-button" onClick={() => changePage('সেটিংস')}>
              {t('dash.backupNow')}
            </button>
            <button
              type="button"
              onClick={() => {
                snoozeBackupReminder()
                setRemindBackup(false)
              }}
            >
              {t('dash.backupLater')}
            </button>
          </div>
        </section>
      )}

      <section className="welcome-section dash-hero">
        <div className="dash-hero-brand">
          <img
            className="dash-hero-logo"
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt=""
            width="56"
            height="56"
          />
          <div>
            <div className="welcome-title">
              {displayMessName(messName, isEnglish)}
            </div>
            <div className="welcome-text">
              {monthName}
            </div>
          </div>
        </div>

        <button
          className="primary-button"
          onClick={() => changePage('কালেকশন')}
        >
          + {t('dash.addDeposit')}
        </button>
      </section>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">
            {t('dash.selectMonth')}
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
              {t('dash.team')}
            </span>
            <span className="stat-icon" style={{ background: '#fdf1dc' }}>
              <NavIcon name="resident" size={18} />
            </span>
          </div>
          <div className="stat-value">{team.all.length}</div>
          <div className="stat-note">
            {t('dash.teamNote', { managers: team.managers.length, assistants: team.assistants.length })}
          </div>
        </div>

        <div className="stat-card stat-deposit">
          <div className="stat-top">
            <span className="stat-label">
              {t('dash.totalDeposit')}
            </span>
            <span className="stat-icon" style={{ background: '#e8f8f0' }}>
              ↓
            </span>
          </div>
          <div className="stat-value">{money(totalDeposit)}</div>
          <div className="stat-note">
            {t('dash.depositRecords', { count: monthDeposits.length })}
          </div>
        </div>

        <div className="stat-card stat-expense">
          <div className="stat-top">
            <span className="stat-label">
              {t('dash.totalExpense')}
            </span>
            <span className="stat-icon" style={{ background: '#fff0ed' }}>
              ↗
            </span>
          </div>
          <div className="stat-value">{money(totalCost)}</div>
          <div className="stat-note">
            {t('dash.expenseNote')}
          </div>
        </div>

        <div className="stat-card stat-balance">
          <div className="stat-top">
            <span className="stat-label">
              {t('dash.balance')}
            </span>
            <span className="stat-icon" style={{ background: '#d6eedd' }}>
              ৳
            </span>
          </div>
          <div className={`stat-value${balance < 0 ? ' is-negative' : ''}`}>
            {money(balance)}
          </div>
          <div className="stat-note">
            {t('dash.balanceNote')}
          </div>
        </div>

      </section>

      <section className="panel dash-team" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">{t('dash.team')}</div>
          <button
            className="panel-link"
            onClick={() => changePage('দায়িত্ব বণ্টন')}
          >
            {t('dash.teamSet')}
          </button>
        </div>
        {team.all.length === 0 ? (
          <div className="dash-muted">{t('dash.teamNone')}</div>
        ) : (
          <div className="dash-team-groups">
            <div>
              <div className="dash-team-label">{t('dash.managers')}</div>
              <div className="dash-chips">
                {team.managers.length === 0 && <span className="dash-muted">—</span>}
                {team.managers.map(person => (
                  <span className="dash-chip dash-chip-manager" key={person.id}>★ {personLabel(person)}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="dash-team-label">{t('dash.assistants')}</div>
              <div className="dash-chips">
                {team.assistants.length === 0 && <span className="dash-muted">—</span>}
                {team.assistants.map(person => (
                  <span className="dash-chip" key={person.id}>{personLabel(person)}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="panel dash-cash" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">{t('coll.cashTitle')}</div>
          <button className="panel-link" onClick={() => changePage('কালেকশন')}>
            {t('dash.cashOpen')}
          </button>
        </div>
        {cash.receivedToDate === 0 && cash.spentToDate === 0 ? (
          <div className="dash-muted">{t('dash.cashNone')}</div>
        ) : (
          <div className="dash-cash-grid">
            <div>
              <span>{t('coll.cashReceived')}</span>
              <strong>{money(cash.monthReceived)}</strong>
            </div>
            <div>
              <span>{t('coll.cashSpent')}</span>
              <strong>{money(cash.monthSpent)}</strong>
            </div>
            <div className="dash-cash-main">
              <span>{t('coll.cashInHand')}</span>
              <strong className={cash.inHand < 0 ? 'is-negative' : ''}>{money(cash.inHand)}</strong>
            </div>
          </div>
        )}
      </section>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">{t('dash.compare')}</div>
          <span className="dash-muted">{monthLabel(prevMonthKey)}</span>
        </div>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th></th>
                <th>{t('dash.colThis')}</th>
                <th>{t('dash.colPrev')}</th>
                <th>{t('dash.colChange')}</th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map(row => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td>{money(row.now)}</td>
                  <td>{hasPrevData ? money(row.prev) : '—'}</td>
                  <td>{changeCell(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!hasPrevData && <div className="dash-muted" style={{ marginTop: 10 }}>{t('dash.noPrev')}</div>}
      </section>

      <section className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div className="panel-title">{t('dash.topItems')}</div>
          <button className="panel-link" onClick={() => changePage('রিপোর্ট')}>
            {t('dash.itemsAll')}
          </button>
        </div>
        {bigItems.length === 0 ? (
          <div className="dash-muted">{t('dash.itemsEmpty')}</div>
        ) : (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>{t('dash.colItem')}</th>
                  <th>{t('dash.colQty')}</th>
                  <th>{t('dash.colAmount')}</th>
                  <th>{t('dash.colPrev')}</th>
                </tr>
              </thead>
              <tbody>
                {bigItems.map(row => (
                  <tr key={`${row.name}|${row.unit}`}>
                    <td>{tv('marketItem', row.name)}</td>
                    <td>{row.qty}{row.unit ? ` ${tv('unit', row.unit)}` : ''}</td>
                    <td>{money(row.amount)}</td>
                    <td>
                      <span className={row.status === 'up' ? 'dash-bad' : row.status === 'down' ? 'dash-good' : 'dash-muted'}>
                        {row.status === 'up' ? '▲ ' : row.status === 'down' ? '▼ ' : ''}
                        {itemStatusText[row.status] || ''}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dashboard-grid">

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              {t('dash.monthSummary')}
            </div>
          </div>

          <div className="summary-list">

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#fff5df' }}>
                  🛒
                </div>
                <div>
                  <div className="summary-name">{t('dash.marketCost')}</div>
                  <div className="summary-date">
                    {t('dash.marketRecords', { count: monthMarkets.length })}
                  </div>
                </div>
              </div>
              <div className="summary-amount negative">{money(totalMarket)}</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#fff0ed' }}>
                  ↗
                </div>
                <div>
                  <div className="summary-name">{t('dash.generalCost')}</div>
                  <div className="summary-date">
                    {t('dash.expenseRecords', { count: monthExpenses.length })}
                  </div>
                </div>
              </div>
              <div className="summary-amount negative">{money(totalExpense)}</div>
            </div>

            <div className="summary-row">
              <div className="summary-info">
                <div className="summary-icon" style={{ background: '#e8f8f0' }}>
                  ↓
                </div>
                <div>
                  <div className="summary-name">{t('dash.totalDeposit')}</div>
                  <div className="summary-date">
                    {t('dash.depositRecords', { count: monthDeposits.length })}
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
              {t('dash.batchOverview')}
            </div>
            <button
              className="panel-link"
              onClick={() => changePage('কালেকশন')}
            >
              {t('dash.viewAll')}
            </button>
          </div>

          <div className="summary-list">
            {collection.rows.length === 0 && (
              <div className="dash-muted">{t('coll.noBatches')}</div>
            )}

            {collection.others.filter(o => Number(o.amount) > 0).map(o => (
              <div className="summary-row" key={o.id}>
                <div className="summary-info">
                  <div className="summary-icon" style={{ background: '#e8f8f0' }}>
                    <NavIcon name="batch" size={18} />
                  </div>
                  <div><div className="summary-name">{o.name}</div></div>
                </div>
                <div className="summary-amount">{money(o.amount)}</div>
              </div>
            ))}

            {collection.rows.map(row => (
              <div className="summary-row" key={row.batch.id}>
                <div className="summary-info">
                  <div className="summary-icon" style={{ background: '#e8f8f0' }}>
                    <NavIcon name="batch" size={18} />
                  </div>
                  <div>
                    <div className="summary-name">{row.batch.name}</div>
                    <div className="summary-date">
                      {t('dash.batchNote', { paid: row.paidCount, total: row.students })}
                    </div>
                  </div>
                </div>
                <div className="summary-amount">{money(row.collected)}</div>
              </div>
            ))}
          </div>
        </div>

      </section>

      <section className="panel activity-panel">
        <div className="panel-header">
          <div className="panel-title">
            {t('dash.recent')}
          </div>
        </div>

        <div className="table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{t('dash.colType')}</th>
                <th>{t('dash.colDetail')}</th>
                <th>{t('dash.colDate')}</th>
                <th>{t('dash.colAmount')}</th>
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
                    {t('dash.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">{t('dash.quickActions')}</div>
        </div>

        <div className="quick-actions">
          <button
            className="quick-action"
            onClick={() => changePage('কালেকশন')}
          >
            <span className="quick-icon" style={{ background: '#e8f8f0' }}>
              <NavIcon name="collection" size={18} />
            </span>
            {t('dash.qaDeposit')}
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('খরচ ব্যবস্থাপনা')}
          >
            <span className="quick-icon" style={{ background: '#fff0ed' }}>
              <NavIcon name="expense" size={18} />
            </span>
            {t('dash.qaExpense')}
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('দায়িত্ব বণ্টন')}
          >
            <span className="quick-icon" style={{ background: '#d6eedd' }}>
              <NavIcon name="duty" size={18} />
            </span>
            {t('dash.qaResident')}
          </button>

          <button
            className="quick-action"
            onClick={() => changePage('বাজার ও রসিদ')}
          >
            <span className="quick-icon" style={{ background: '#fff5df' }}>
              <NavIcon name="market" size={18} />
            </span>
            {t('dash.qaMarket')}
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
        {t('dash.footer')}
      </div>

    </div>
  )
}

function App() {
  const [activePage, setActivePage] = useState('ড্যাশবোর্ড')
  const { isEnglish, setLanguage, t } = useLanguage()
  const [moreOpen, setMoreOpen] = useState(false)
  const [messName, setMessName] = useState(() => localStorage.getItem('nargis-mess-name-v1') || 'Nargis Mess')
  const [data] = useMessData()
  const { user: cloudUser } = useAuth()
  const isAdmin = cloudUser?.role === 'admin'

  const activeItem = menuItems.find(item => item.label === activePage)
  const title = getMenuLabel(activePage, isEnglish)
  const subtitle = activeItem
    ? activeItem.subtitle[isEnglish ? 'en' : 'bn']
    : ''

  useEffect(() => {
    if (!moreOpen) return undefined
    function closeOnEscape(event) {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [moreOpen])

  function changePage(label) {
    setActivePage(label)
    setMoreOpen(false)
  }

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <img
            className="brand-logo"
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt=""
            width="46"
            height="46"
          />
          <div>
            <div className="brand-name">{displayMessName(messName, isEnglish)}</div>
            <div className="brand-subtitle">Management System</div>
          </div>
        </div>

        <div className="nav-label">MAIN MENU</div>

        <nav className="nav-menu">
          {visibleMenuItems.map(item => (
            <button
              className={`nav-item ${
                activePage === item.label ? 'active' : ''
              }`}
              key={item.label}
              onClick={() => changePage(item.label)}
            >
              <span className="nav-icon"><NavIcon name={item.icon} /></span>
              <span><span className="nav-number">{menuNumber(item)}.</span> {getMenuLabel(item.label, isEnglish)}</span>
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
          <img
            className="topbar-logo"
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt=""
            width="36"
            height="36"
          />
          <div className="topbar-title">
            <div className="page-heading">{title}</div>
            <div className="page-subheading">{subtitle}</div>
          </div>

          <div className="topbar-actions">
            <CloudChip />
            <button
              className="language-button"
              onClick={() => setLanguage(isEnglish ? 'bn' : 'en')}
            >
              {isEnglish ? 'বাংলা' : 'English'}
            </button>
            <UserMenu />
          </div>
        </header>

        <div className="page-content">

          {activePage === 'Resident Management' ? (
            <ResidentManagement />
          ) : activePage === 'Batch Management' ? (
            isAdmin ? <BatchManagement /> : <div className="resident-panel"><p>{t('cloud.adminOnlyPage')}</p></div>
          ) : activePage === 'দায়িত্ব বণ্টন' ? (
            <ResponsibilityManagement />
          ) : activePage === 'কালেকশন' ? (
            <CollectionEasy />
          ) : activePage === 'জমা ব্যবস্থাপনা' ? (
            <DepositManagement />
          ) : activePage === 'খরচ ব্যবস্থাপনা' ? (
            <ExpenseManagement />
          ) : activePage === 'বাজার ও রসিদ' ? (
            <MarketManagement />
          ) : activePage === 'কালেকশন রিপোর্ট' ? (
            <Suspense fallback={<div className="panel">{t('pageLoading')}</div>}>
              <CollectionReport />
            </Suspense>
          ) : activePage === 'মাসিক বিবরণী' ? (
            <Suspense fallback={<div className="panel">{t('pageLoading')}</div>}>
              <MonthlyStatement />
            </Suspense>
          ) : activePage === 'রিপোর্ট' ? (
            <Suspense fallback={<div className="panel">{t('pageLoading')}</div>}>
              <ReportManagement />
            </Suspense>
          ) : activePage === 'সহায়িকা' ? (
            <Suspense fallback={<div className="panel">{t('pageLoading')}</div>}>
              <HelpPage />
            </Suspense>
          ) : activePage === 'সেটিংস' ? (
            <SettingsManagement
              isEnglish={isEnglish}
              setLanguage={setLanguage}
              setMessName={setMessName}
            />
          ) : activePage === 'ড্যাশবোর্ড' ? (
            <Dashboard
              isEnglish={isEnglish}
              changePage={changePage}
              data={data}
              messName={messName}
            />
          ) : (
            <div className="panel">
              <h2>{title}</h2>
              <p>{t('comingSoon')}</p>
            </div>
          )}

        </div>
      </main>

      <nav className="mobile-nav">
        {mobilePrimaryItems.map(item => (
          <button
            className={`nav-item ${
              activePage === item.label ? 'active' : ''
            }`}
            key={item.label}
            onClick={() => changePage(item.label)}
          >
            <span className="nav-icon"><NavIcon name={item.icon} /></span>
            <span>{item.short[isEnglish ? 'en' : 'bn']}</span>
          </button>
        ))}

        <button
          className={`nav-item ${
            moreOpen || mobileMoreItems.some(item => item.label === activePage)
              ? 'active'
              : ''
          }`}
          onClick={() => setMoreOpen(open => !open)}
          aria-haspopup="menu"
          aria-expanded={moreOpen}
        >
          <span className="nav-icon"><NavIcon name="more" /></span>
          <span>{t('more')}</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          className="mobile-more-backdrop"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="mobile-more-sheet"
            role="menu"
            onClick={event => event.stopPropagation()}
          >
            <div className="mobile-more-title">{t('allPages')}</div>

            {mobileMoreItems.map(item => (
              <button
                role="menuitem"
                className={`nav-item ${
                  activePage === item.label ? 'active' : ''
                }`}
                key={item.label}
                onClick={() => changePage(item.label)}
              >
                <span className="nav-icon"><NavIcon name={item.icon} /></span>
                <span><span className="nav-number">{menuNumber(item)}.</span> {getMenuLabel(item.label, isEnglish)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}

export default App
