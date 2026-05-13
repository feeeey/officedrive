import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Upload,
  Download,
  Link2,
  Link2Off,
  Trash2,
  Search,
  File as FileIcon,
  Copy,
  Loader2,
  Inbox,
} from 'lucide-react'
import { api, type FileItem, type User } from '@/api/client'
import { formatBytes, formatDate } from '@/lib/format'
import { useToast } from '@/components/Toast'
import { Modal } from '@/components/Modal'

export function Files({ user, adminScope = false }: { user: User; adminScope?: boolean }) {
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [uploading, setUploading] = useState<{ name: string; pct: number } | null>(null)
  const [confirmDel, setConfirmDel] = useState<FileItem | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)
  const { push } = useToast()

  const refresh = useCallback(async () => {
    try {
      const list = await api.listFiles(adminScope ? 'all' : undefined)
      setFiles(list)
    } catch (e) {
      push((e as Error).message, 'error')
    } finally {
      setLoading(false)
    }
  }, [adminScope, push])

  useEffect(() => { void refresh() }, [refresh])

  async function doUpload(files: FileList | null) {
    if (!files || files.length === 0) return
    for (const f of Array.from(files)) {
      setUploading({ name: f.name, pct: 0 })
      try {
        await api.uploadFile(f, (pct) => setUploading({ name: f.name, pct }))
        push(`已上传 ${f.name}`, 'success')
      } catch (e) {
        push(`上传失败：${(e as Error).message}`, 'error')
      }
    }
    setUploading(null)
    void refresh()
  }

  useEffect(() => {
    const el = dropRef.current
    if (!el) return
    const enter = (e: DragEvent) => { e.preventDefault(); setDrag(true) }
    const leave = (e: DragEvent) => { e.preventDefault(); setDrag(false) }
    const over = (e: DragEvent) => { e.preventDefault() }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      setDrag(false)
      if (e.dataTransfer?.files) void doUpload(e.dataTransfer.files)
    }
    el.addEventListener('dragenter', enter)
    el.addEventListener('dragleave', leave)
    el.addEventListener('dragover', over)
    el.addEventListener('drop', drop)
    return () => {
      el.removeEventListener('dragenter', enter)
      el.removeEventListener('dragleave', leave)
      el.removeEventListener('dragover', over)
      el.removeEventListener('drop', drop)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function share(f: FileItem) {
    try {
      const { shareToken } = await api.createShare(f.id)
      setFiles((s) => s.map((x) => (x.id === f.id ? { ...x, shareToken } : x)))
      const url = `${location.origin}/d/${shareToken}`
      await navigator.clipboard.writeText(url).catch(() => {})
      push('已生成直链并复制到剪贴板', 'success')
    } catch (e) {
      push((e as Error).message, 'error')
    }
  }

  async function revoke(f: FileItem) {
    try {
      await api.revokeShare(f.id)
      setFiles((s) => s.map((x) => (x.id === f.id ? { ...x, shareToken: '' } : x)))
      push('已撤销直链', 'success')
    } catch (e) {
      push((e as Error).message, 'error')
    }
  }

  async function copyLink(token: string) {
    const url = `${location.origin}/d/${token}`
    try {
      await navigator.clipboard.writeText(url)
      push('链接已复制', 'success')
    } catch {
      push(url, 'info')
    }
  }

  async function del(f: FileItem) {
    try {
      await api.deleteFile(f.id)
      setFiles((s) => s.filter((x) => x.id !== f.id))
      push(`已删除 ${f.name}`, 'success')
    } catch (e) {
      push((e as Error).message, 'error')
    } finally {
      setConfirmDel(null)
    }
  }

  const filtered = files.filter(
    (f) =>
      !q ||
      f.name.toLowerCase().includes(q.toLowerCase()) ||
      (f.owner ?? '').toLowerCase().includes(q.toLowerCase()),
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-100">
            {adminScope ? '所有文件' : '我的文件'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {adminScope ? '查看系统内全部上传文件' : '上传、管理、生成内网直链'}
          </p>
        </div>
        <div className="flex w-full max-w-xs items-center gap-2 sm:w-auto">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-8"
              placeholder="搜索文件名或上传者"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {!adminScope && (
            <button className="btn-primary" onClick={() => inputRef.current?.click()}>
              <Upload className="h-4 w-4" /> 上传
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => doUpload(e.target.files)}
          />
        </div>
      </div>

      {!adminScope && (
        <div
          ref={dropRef}
          className={`card flex flex-col items-center justify-center gap-2 px-6 py-8 text-center transition ${
            drag ? 'ring-2 ring-brand-400/60' : ''
          }`}
        >
          <Upload className="h-6 w-6 text-slate-500" />
          <p className="text-sm text-slate-300">拖拽文件到此处上传，或点击右上角"上传"</p>
          <p className="text-xs text-slate-500">单文件大小上限由服务器配置</p>
          {uploading && (
            <div className="mt-3 w-full max-w-sm">
              <div className="mb-1 flex justify-between text-xs text-slate-400">
                <span className="truncate pr-3">{uploading.name}</span>
                <span>{uploading.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full bg-brand-500 transition-all"
                  style={{ width: `${uploading.pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-12 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> 加载中…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <Inbox className="h-8 w-8" />
            <p className="text-sm">{q ? '没有匹配的文件' : '还没有文件，先上传一个吧'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-medium">文件</th>
                  {adminScope && <th className="px-4 py-2.5 font-medium">上传者</th>}
                  <th className="px-4 py-2.5 font-medium">大小</th>
                  <th className="px-4 py-2.5 font-medium">上传时间</th>
                  <th className="px-4 py-2.5 font-medium">直链</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => (
                  <tr
                    key={f.id}
                    className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <FileIcon className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate" title={f.name}>{f.name}</span>
                      </div>
                    </td>
                    {adminScope && <td className="px-4 py-3 text-slate-300">{f.owner}</td>}
                    <td className="px-4 py-3 text-slate-300">{formatBytes(f.size)}</td>
                    <td className="px-4 py-3 text-slate-400">{formatDate(f.createdAt)}</td>
                    <td className="px-4 py-3">
                      {f.shareToken ? (
                        <button
                          className="chip cursor-pointer hover:bg-white/[0.08]"
                          onClick={() => copyLink(f.shareToken!)}
                          title="点击复制"
                        >
                          <Copy className="h-3 w-3" /> 已开启
                        </button>
                      ) : (
                        <span className="chip text-slate-500">未开启</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <a
                          href={`/api/files/${f.id}/download`}
                          className="btn-ghost h-8 px-2.5"
                          title="下载"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        {f.shareToken ? (
                          <button
                            className="btn-ghost h-8 px-2.5"
                            onClick={() => revoke(f)}
                            title="撤销直链"
                          >
                            <Link2Off className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            className="btn-ghost h-8 px-2.5"
                            onClick={() => share(f)}
                            title="生成直链"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          className="btn-ghost h-8 px-2.5 hover:text-rose-300"
                          onClick={() => setConfirmDel(f)}
                          title="删除"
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

      <Modal
        open={!!confirmDel}
        title="确认删除"
        onClose={() => setConfirmDel(null)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setConfirmDel(null)}>取消</button>
            <button className="btn-danger" onClick={() => confirmDel && del(confirmDel)}>删除</button>
          </>
        }
      >
        将永久删除文件 <span className="text-slate-100">{confirmDel?.name}</span>，且无法恢复。
      </Modal>
    </div>
  )
}
