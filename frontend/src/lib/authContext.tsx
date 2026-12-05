import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiRequest, setAuthTokenProvider, TEST_TOKEN_STORAGE_KEY } from './api'
import { isSupabaseConfigured, supabase } from './supabase'
import type { Profile } from '@/types/api'

interface AuthContextValue {
  profile: Profile | null
  isLoading: boolean
  isAuthenticated: boolean
  isSupabaseReady: boolean
  authError: string | null
  refreshProfile: () => Promise<Profile | null>
  signOut: () => Promise<void>
  setLocalSessionToken: (token: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const getActiveToken = useCallback(async (): Promise<string | null> => {
    if (supabase) {
      const { data } = await supabase.auth.getSession()
      if (data.session?.access_token) {
        return data.session.access_token
      }
    }
    return window.localStorage.getItem(TEST_TOKEN_STORAGE_KEY)
  }, [])

  useEffect(() => {
    setAuthTokenProvider(getActiveToken)
  }, [getActiveToken])

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    setAuthError(null)
    try {
      const token = await getActiveToken()
      if (!token) {
        setProfile(null)
        return null
      }
      const p = await apiRequest<Profile>('/auth/session')
      setProfile(p)
      return p
    } catch (err) {
      setProfile(null)
      setAuthError(err instanceof Error ? err.message : 'Session validation failed')
      return null
    } finally {
      setIsLoading(false)
    }
  }, [getActiveToken])

  useEffect(() => {
    void refreshProfile()
    if (!supabase) return
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refreshProfile()
    })
    return () => subscription.unsubscribe()
  }, [refreshProfile])

  const signOut = useCallback(async () => {
    try {
      const token = await getActiveToken()
      if (token) {
        await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined)
      }
      if (supabase) {
        await supabase.auth.signOut()
      }
    } finally {
      window.localStorage.removeItem(TEST_TOKEN_STORAGE_KEY)
      setProfile(null)
    }
  }, [getActiveToken])

  const setLocalSessionToken = useCallback(
    async (token: string) => {
      window.localStorage.setItem(TEST_TOKEN_STORAGE_KEY, token)
      await refreshProfile()
    },
    [refreshProfile],
  )

  return (
    <AuthContext.Provider
      value={{
        profile,
        isLoading,
        isAuthenticated: Boolean(profile),
        isSupabaseReady: isSupabaseConfigured,
        authError,
        refreshProfile,
        signOut,
        setLocalSessionToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
