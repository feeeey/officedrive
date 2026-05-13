import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import { api, type User } from './api/client'
import { Login } from './pages/Login'
import { Files } from './pages/Files'
import { Admin } from './pages/Admin'
import { TopBar } from './components/TopBar'
import { ToastProvider } from './components/Toast'

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined) // undefined = loading
  const nav = useNavigate()
  const loc = useLocation()

  useEffect(() => {
    api.me()
      .then(setUser)
      .catch(() => setUser(null))
  }, [])

  useEffect(() => {
    if (user === null && loc.pathname !== '/login') nav('/login', { replace: true })
    if (user && loc.pathname === '/login') nav('/files', { replace: true })
  }, [user, loc.pathname, nav])

  if (user === undefined) return <SplashLoader />

  return (
    <ToastProvider>
      <div className="min-h-screen text-slate-100">
        {user && <TopBar user={user} onLogout={() => setUser(null)} />}
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Routes>
            <Route path="/login" element={<Login onLogin={setUser} />} />
            <Route path="/files" element={user ? <Files user={user} /> : <Navigate to="/login" replace />} />
            <Route
              path="/admin"
              element={
                user?.role === 'admin' ? <Admin /> : <Navigate to={user ? '/files' : '/login'} replace />
              }
            />
            <Route path="*" element={<Navigate to={user ? '/files' : '/login'} replace />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  )
}

function SplashLoader() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/10 border-t-brand-400" />
    </div>
  )
}
