import { useCallback, useEffect, useState } from 'react'
import { Users, FolderOpen, Plus, Trash2, KeyRound, ShieldCheck, ShieldOff, Loader2 } from 'lucide-react'
import clsx from 'clsx'
import { api, type AdminUser, type User } from '@/api/client'
import { Modal } from '@/components/Modal'
import { useToast } from '@/components/Toast'
import { Files } from './Files'
import { formatDate } from '@/lib/format'

type Tab = 'users' | 'files'

export function Admin() {
  const [tab, setTab] = useState<Tab>('users')
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-100">管理控制台</h2>
          <p className="mt-1 text-sm text-slate-500">管理用户与查看所有上传文件</p>
        </div>
        <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.04] p-1">
          <TabBtn active={tab === 'users'} onClick={() => setTab('users')} icon={<Users className="h-3.5 w-3.5" />}>
            用户
          </TabBtn>
          <TabBtn active={tab === 'files'} onClick={() => setTab('files')} icon={<FolderOpen className="h-3.5 w-3.5" />}>
            全部文件
          </TabBtn>
        </div>
      </div>
      {tab === 'users' ? (
        <UsersPanel />
      ) : (
        <Files user={{ id: 0, username: 'admin', role: 'admin' } as User} adminScope />
      )}
    </div>
  )
}

function TabBtn({
  active, onClick, children, icon,
}: { active: boolean; onClick: () => void; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition',
        active ? 'bg-white/[0.08] text-slate-100 shadow-soft' : 'text-slate-400 hover:text-slate-200',
      )}
    >
      {icon}
      {children}
    </button>
  )
}

function UsersPanel() {
  const [list, setList] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [resetFor, setResetFor] = useState<AdminUser | null>(null)
  const [delFor, setDelFor] = useState<AdminUser | null>(null)
  const { push } = useToast()

  const refresh = useCallback(async () => {
    try {
      setList(await api.listUsers())
    } catch (e) {
      push((e as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }, [push])

  useEffect(() => { void refresh() }, [refresh])

  async function toggleRole(u: AdminUser) {
    const next = u.role === 'admin' ? 'user' : 'admin'
    try {
      await api.updateUser(u.id, { role: next })
      setList((s) => s.map((x) => (x.id === u.id ? { ...x, role: next } : x)))
      push(`已${next === 'admin' ? '提升' : '撤销'} ${u.username} 的管理员权限`, 'success')
    } catch (e) {
      push((e as Error).message, 'error')
    }
  }

  return (
    <>
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
          <div className="text-sm text-slate-400">
            共 <span className="text-slate-100">{list.length}</span> 个用户
          </div>
          <button className="btn-primary h-9" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> 新建用户
          </button>
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-12 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> 加载中…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-medium">用户名</th>
                  <th className="px-4 py-2.5 font-medium">角色</th>
                  <th className="px-4 py-2.5 font-medium">文件数</th>
                  <th className="px-4 py-2.5 font-medium">创建时间</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3 text-slate-100">{u.username}</td>
                    <td className="px-4 py-3">
                      <span className={clsx('chip', u.role === 'admin' && 'border-brand-400/30 bg-brand-500/10 text-brand-200')}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{u.files}</td>
                    <td className="px-4 py-3 text-slate-400">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          className="btn-ghost h-8 px-2.5"
                          onClick={() => toggleRole(u)}
                          title={u.role === 'admin' ? '撤销管理员' : '提升为管理员'}
                        >
                          {u.role === 'admin' ? (
                            <ShieldOff className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          className="btn-ghost h-8 px-2.5"
                          onClick={() => setResetFor(u)}
                          title="重置密码"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                        <button
                          className="btn-ghost h-8 px-2.5 hover:text-rose-300"
                          onClick={() => setDelFor(u)}
                          title="删除用户"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateUserModal open={showCreate} onClose={() => setShowCreate(false)} onCreated={refresh} />
      <ResetPasswordModal user={resetFor} onClose={() => setResetFor(null)} />
      <Modal
        open={!!delFor}
        title="删除用户"
        onClose={() => setDelFor(null)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setDelFor(null)}>取消</button>
            <button
              className="btn-danger"
              onClick={async () => {
                if (!delFor) return
                try {
                  await api.deleteUser(delFor.id)
                  push(`已删除 ${delFor.username}`, 'success')
                  setDelFor(null)
                  void refresh()
                } catch (e) {
                  push((e as Error).message, 'error')
                }
              }}
            >
              删除
            </button>
          </>
        }
      >
        将永久删除用户 <span className="text-slate-100">{delFor?.username}</span> 及其名下所有文件。
      </Modal>
    </>
  )
}

function CreateUserModal({
  open, onClose, onCreated,
}: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'admin' | 'user'>('user')
  const [busy, setBusy] = useState(false)
  const { push } = useToast()

  useEffect(() => {
    if (open) { setUsername(''); setPassword(''); setRole('user') }
  }, [open])

  async function submit() {
    if (!username || !password) return
    setBusy(true)
    try {
      await api.createUser(username.trim(), password, role)
      push(`已创建用户 ${username}`, 'success')
      onCreated()
      onClose()
    } catch (e) {
      push((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="新建用户"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>取消</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !username || !password}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}创建
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400">用户名</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400">初始密码</label>
          <input type="text" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400">角色</label>
          <div className="flex gap-2">
            <RolePill active={role === 'user'} onClick={() => setRole('user')} label="普通用户" />
            <RolePill active={role === 'admin'} onClick={() => setRole('admin')} label="管理员" />
          </div>
        </div>
      </div>
    </Modal>
  )
}

function RolePill({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'flex-1 rounded-lg border px-3 py-2 text-sm transition',
        active
          ? 'border-brand-400/50 bg-brand-500/15 text-brand-100'
          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]',
      )}
    >
      {label}
    </button>
  )
}

function ResetPasswordModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const { push } = useToast()
  useEffect(() => { if (user) setPw('') }, [user])
  async function submit() {
    if (!user || !pw) return
    setBusy(true)
    try {
      await api.updateUser(user.id, { password: pw })
      push(`已重置 ${user.username} 的密码`, 'success')
      onClose()
    } catch (e) {
      push((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open={!!user}
      title={`重置密码 · ${user?.username ?? ''}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>取消</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !pw}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}保存
          </button>
        </>
      }
    >
      <div className="space-y-1.5">
        <label className="text-xs text-slate-400">新密码</label>
        <input className="input" type="text" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
    </Modal>
  )
}
