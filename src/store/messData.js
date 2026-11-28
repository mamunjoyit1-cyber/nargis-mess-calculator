
import { useEffect, useState } from 'react'

const STORAGE_KEY = 'nargis-mess-data-v1'

export const initialBatches = [
  'B3', 'B4', 'B5', 'B6',
  'D3', 'D4', 'D5', 'D6',
  'M3', 'M4', 'M5', 'M6',
].map((name, index) => ({
  id: index + 1,
  name,
}))

export const initialResidents = [
  { id: 1, name: 'বাসনা', batch: 'Senior Group', room: 'B3', status: 'Active' },
  { id: 2, name: 'মিম', batch: 'Senior Group', room: 'B3', status: 'Active' },
  { id: 3, name: 'সুস্মিতা', batch: 'Junior Group', room: 'B4', status: 'Active' },
  { id: 4, name: 'সাহিদা ইসলাম দোলা', batch: 'Junior Group', room: 'B5', status: 'Active' },
  { id: 5, name: 'জান্নাতুল ইসলাম', batch: 'Junior Group', room: 'B6', status: 'Active' },
  { id: 6, name: 'সারমিন ইসলাম মিম', batch: 'Junior Group', room: 'B6', status: 'Active' },
  { id: 7, name: 'ঐশী', batch: 'Junior Group', room: 'D3', status: 'Active' },
  { id: 8, name: 'নিপা', batch: 'Junior Group', room: 'D3', status: 'Active' },
  { id: 9, name: 'মেঘলা দাস', batch: 'Junior Group', room: 'D4', status: 'Active' },
  { id: 10, name: 'ফারজানা আক্তার', batch: 'Junior Group', room: 'D4', status: 'Active' },
  { id: 11, name: 'তমা মন্ডল', batch: 'Junior Group', room: 'D5', status: 'Active' },
  { id: 12, name: 'অনন্যা রায়', batch: 'Junior Group', room: 'D5', status: 'Active' },
  { id: 13, name: 'লাবনী দত্ত', batch: 'Junior Group', room: 'D6', status: 'Active' },
  { id: 14, name: 'স্বর্না মন্ডল', batch: 'Junior Group', room: 'D6', status: 'Active' },
  { id: 15, name: 'পুস্পিতা', batch: 'Junior Group', room: 'M3', status: 'Active' },
  { id: 16, name: 'মৌমিতা', batch: 'Junior Group', room: 'M4', status: 'Active' },
  { id: 17, name: 'জয়া', batch: 'Junior Group', room: 'M4', status: 'Active' },
  { id: 18, name: 'আয়শা খাতুন', batch: 'Junior Group', room: 'M5', status: 'Active' },
  { id: 19, name: 'স্বর্না রানী', batch: 'Junior Group', room: 'M5', status: 'Active' },
  { id: 20, name: 'নাইমা আক্তার', batch: 'Junior Group', room: 'M6', status: 'Active' },
]

const defaultData = {
  batches: initialBatches,
  residents: initialResidents,
}

function readMessData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : defaultData
  } catch {
    return defaultData
  }
}

export function useMessData() {
  const [data, setData] = useState(readMessData)

  useEffect(() => {
    const refreshData = () => setData(readMessData())

    window.addEventListener('storage', refreshData)
    window.addEventListener('mess-data-updated', refreshData)

    return () => {
      window.removeEventListener('storage', refreshData)
      window.removeEventListener('mess-data-updated', refreshData)
    }
  }, [])

  function updateMessData(nextData) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData))
    setData(nextData)
    window.dispatchEvent(new Event('mess-data-updated'))
  }

  return [data, updateMessData]
}
