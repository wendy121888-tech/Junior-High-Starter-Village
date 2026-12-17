import { useEffect, useState, useSyncExternalStore } from 'react'
import { createController, subscribeGrowthChanges } from '../services/dailyGrowth'

export function useGrowthStore() {
  const [controller] = useState(() => createController({
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, raw) => window.localStorage.setItem(key, raw),
  }, () => new Date()))
  const state = useSyncExternalStore(controller.subscribe, controller.get)
  useEffect(() => {
    const stop = subscribeGrowthChanges(window, controller.external)
    const timer = window.setInterval(controller.tick, 1000)
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!controller.get().pending) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('focus', controller.tick)
    window.addEventListener('beforeunload', beforeUnload)
    controller.initialize()
    return () => {
      stop()
      clearInterval(timer)
      window.removeEventListener('focus', controller.tick)
      window.removeEventListener('beforeunload', beforeUnload)
    }
  }, [controller])
  return { controller, state }
}
