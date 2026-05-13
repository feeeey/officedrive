import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogOut, FolderOpen, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'
import type { User } from '@/api/client'
import { api } from '@/api/client'

export function TopBar({ user, onLogout }: { user: User; onLogout: () => void }) {
  const nav = useNavigate()
  const out = async () => {
    try { await api.logout() } catch {}
    onLogout()
    nav('/login', { replace: true })
  }
  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-slate-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-700 shadow-soft">
            <FolderOpen className="h-4 w-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100">OfficeDrive</span>
          <span className="hidden sm:inline text-xs text-slate-500">· 内网文件共享</span>
        </Link>
        <nav className="flex items-center gap-1.5">
          <Tab to="/files" label="我的文件" />
          {user.role === 'admin' && <Tab to="/admin" label="管理" icon={<ShieldCheck className="h-3.5 w-3.5" />} />}
          <div className="mx-2 hidden h-5 w-px bg-white/10 sm:block" />
          <div className="hidden text-xs text-slate-400 sm:block">
            <span className="text-slate-500">登录为</span>{' '}
            <span className="text-slate-200">{user.username}</span>
            {user.role === 'admin' && <span className="ml-1 chip">admin</span>}
          </div>
          <button onClick={out} className="btn-ghost ml-1.5 h-9 px-3" title="退出登录">
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">退出</span>
          </button>
        </nav>
      </div>
    </header>
  )
}

function Tab({ to, label, icon }: { to: string; label: string; icon?: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        clsx(
          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition',
          isActive
            ? 'bg-white/[0.06] text-slate-100 shadow-soft ring-1 ring-white/10'
            : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  )
}
