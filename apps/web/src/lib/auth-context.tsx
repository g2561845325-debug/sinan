"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

// ── Types ──────────────────────────────────────────────────────────────────

export type AuthUser = {
  id: string
  displayName?: string
  role: string
  trustLevel?: number
}

type AuthState = {
  user: AuthUser | null
  loading: boolean
  login: (params: LoginParams) => Promise<{ error?: string }>
  register: (params: RegisterParams) => Promise<{ error?: string }>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

export type LoginParams = {
  email?: string
  phone?: string
  password: string
}

export type RegisterParams = {
  email?: string
  phone?: string
  password: string
  inviteCode?: string
}

// ── Context ────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthState | null>(null)

const channelName = "zaichang-session"

export function notifySessionChange() {
  if (typeof BroadcastChannel === "undefined") return
  const channel = new BroadcastChannel(channelName)
  channel.postMessage("changed")
  channel.close()
}

function authError(status: number, seconds: number) {
  switch (status) {
    case 400: return "请检查账号格式和密码长度"
    case 401: return "账号或密码不正确，请重新输入"
    case 403: return "当前为邀请注册，请输入邀请码"
    case 409: return "该账号已注册，请直接登录"
    case 422: return "邀请码无效或已被使用"
    case 429: return "尝试次数过多，请在 " + (seconds > 60 ? Math.ceil(seconds / 60) + " 分钟" : seconds + " 秒") + "后重试"
    default: return "账号服务暂时不可用，请稍后再试"
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const client = useQueryClient()
  const revision = useRef(0)

  const refresh = useCallback(async () => {
    const id = ++revision.current
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" })
      const data = res.ok ? await res.json() : null
      if (id === revision.current) setUser(data?.user ?? null)
    } catch {
      if (id === revision.current) setUser(null)
    } finally {
      if (id === revision.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(channelName)
    if (channel) channel.onmessage = () => {
      client.clear()
      void refresh()
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) void refresh()
    }
    window.addEventListener("pageshow", restore)
    return () => { channel?.close(); window.removeEventListener("pageshow", restore) }
  }, [client, refresh])

  const authenticate = useCallback(async (action: "login" | "register", params: RegisterParams) => {
    try {
      const res = await fetch("/api/auth/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      })
      const data = await res.json()
      if (!res.ok || !data.user) return { error: authError(res.status, data.retryAfter ?? 60) }
      revision.current++
      client.clear()
      setUser(data.user)
      setLoading(false)
      notifySessionChange()
      return {}
    } catch {
      return { error: "网络错误，请稍后重试" }
    }
  }, [client])

  const login = useCallback((params: LoginParams) => authenticate("login", params), [authenticate])
  const register = useCallback((params: RegisterParams) => authenticate("register", params), [authenticate])

  const logout = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" })
      if (!response.ok) throw new Error()
      revision.current++
      client.clear()
      notifySessionChange()
      window.location.replace("/")
    } catch {
      toast.error("退出失败，请检查网络后重试")
    }
  }, [client])

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return ctx
}
