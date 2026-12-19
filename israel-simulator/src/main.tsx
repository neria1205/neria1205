import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App'
import { installStorageFallback } from './utils/safeStorage'

installStorageFallback()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
