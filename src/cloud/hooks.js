import { useSyncExternalStore } from 'react'
import { authStore, syncStore } from './cloud.js'

export function useAuth() {
  return useSyncExternalStore(authStore.subscribe, authStore.get)
}

export function useSyncState() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.get)
}
