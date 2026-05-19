import { useEffect, useState } from 'react'
import Overlay from './components/Overlay'
import SettingsPanel from './components/SettingsPanel'

export default function App() {
  const [page, setPage] = useState<string>('')

  useEffect(() => {
    const hash = window.location.hash.replace('#/', '') || '/'
    setPage(hash)
  }, [])

  if (page === 'overlay') {
    return <Overlay />
  }

  if (page === 'settings') {
    return <SettingsPanel />
  }

  // 默认隐藏页面（主窗口不可见）
  return <div className="hidden" />
}
