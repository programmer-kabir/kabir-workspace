import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import { CashFlowProvider } from './context/CashFlowContext'
import { AlertProvider } from './context/AlertContext'
import { LockProvider } from './context/LockContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AlertProvider>
      <AuthProvider>
        <LockProvider>
          <CashFlowProvider>
            <App />
          </CashFlowProvider>
        </LockProvider>
      </AuthProvider>
    </AlertProvider>
  </StrictMode>,
)
