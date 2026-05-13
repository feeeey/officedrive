import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderOpen, Loader2 } from 'lucide-react'
import { api, type User } from '@/api/client'

export function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const nav = useNavigate()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      const u = await api.login(username.trim(), password)
      onLogin(u)
      nav('/files', { replace: true })
    } catch (e) {
      setErr((e as Error).message || '登录失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 shadow-soft">
            <FolderOpen className="h-6 w-6 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">OfficeDrive</h1>
            <p className="mt-1 text-xs text-slate-500">企业内网文件共享 · 登录后管理你的文件</p>
          </div>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">用户名</label>
            <input
              autoFocus
              className="input"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="请输入用户名"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">密码</label>
            <input
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          {err && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {err}
            </div>
          )}
          <button type="submit" className="btn-primary w-full" disabled={loading || !username || !password}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            登录
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-600">
          仅限内网访问 · 联系管理员获取账号
        </p>
      </div>
    </div>
  )
}
