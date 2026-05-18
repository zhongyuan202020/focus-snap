import React from 'react'
import Overlay from './components/Overlay'
import SettingsPanel from './components/SettingsPanel'

const App: React.FC = () => {
  const isOverlay = window.location.hash === '#/overlay'

  if (isOverlay) {
    return <Overlay />
  }

  return <SettingsPanel />
}

export default App