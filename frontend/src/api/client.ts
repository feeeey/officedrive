export type User = { id: number; username: string; role: 'admin' | 'user' }

export type FileItem = {
  id: number
  ownerId: number
  owner?: string
  name: string
  size: number
  mimeType: string
  shareToken?: string
  createdAt: string
}

export type AdminUser = User & { files: number; createdAt: string }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
  if (res.status === 204) return undefined as T
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text()
  if (!res.ok) {
    const msg = typeof data === 'object' && data && 'error' in data ? (data as any).error : String(data || res.statusText)
    throw new Error(msg)
  }
  return data as T
}

export const api = {
  me: () => request<User>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<User>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => request<{ status: string }>('/api/auth/logout', { method: 'POST' }),

  listFiles: (scope?: 'all') => request<FileItem[]>(`/api/files${scope ? `?scope=${scope}` : ''}`),
  uploadFile: (file: File, onProgress?: (pct: number) => void) =>
    new Promise<FileItem>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', '/api/files')
      xhr.withCredentials = true
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100))
      }
      xhr.onload = () => {
        try {
          const body = JSON.parse(xhr.responseText)
          if (xhr.status >= 200 && xhr.status < 300) resolve(body)
          else reject(new Error(body.error || xhr.statusText))
        } catch {
          reject(new Error(xhr.statusText || 'upload failed'))
        }
      }
      xhr.onerror = () => reject(new Error('network error'))
      const fd = new FormData()
      fd.append('file', file)
      xhr.send(fd)
    }),
  deleteFile: (id: number) => request<{ status: string }>(`/api/files/${id}`, { method: 'DELETE' }),
  createShare: (id: number) =>
    request<{ shareToken: string }>(`/api/files/${id}/share`, { method: 'POST' }),
  revokeShare: (id: number) =>
    request<{ status: string }>(`/api/files/${id}/share`, { method: 'DELETE' }),

  listUsers: () => request<AdminUser[]>('/api/admin/users'),
  createUser: (username: string, password: string, role: 'admin' | 'user') =>
    request<AdminUser>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    }),
  updateUser: (id: number, patch: { password?: string; role?: 'admin' | 'user' }) =>
    request<{ status: string }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteUser: (id: number) => request<{ status: string }>(`/api/admin/users/${id}`, { method: 'DELETE' }),
}
