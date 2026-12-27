import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as api from '../lib/api';
import type { AuthUser } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isMaintainer: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  register: (data: {
    name: string;
    username: string;
    password: string;
    github?: string;
    bio?: string;
  }) => Promise<AuthUser>;
  loginAdmin: (token: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateProfile: (data: {
    name?: string;
    github?: string;
    bio?: string;
    avatarUrl?: string;
    avatarMediaId?: string | null;
    expertise?: string[];
  }) => Promise<AuthUser>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(() => Boolean(api.getAuthToken()));

  useEffect(() => {
    let cancelled = false;
    const token = api.getAuthToken();
    if (!token) return;

    api
      .getMe()
      .then((resolved) => {
        if (!cancelled) setUser(resolved);
      })
      .catch(() => {
        if (!cancelled) {
          api.clearAuthTokens();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await api.loginContributor({ username, password });
    api.storeSessionToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(
    async (data: { name: string; username: string; password: string; github?: string; bio?: string }) => {
      const result = await api.registerContributor(data);
      api.storeSessionToken(result.token);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const loginAdmin = useCallback(async (token: string) => {
    const result = await api.authenticateAdmin(token);
    api.storeAdminToken(token);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    const sessionToken = api.getSessionToken();
    try {
      if (sessionToken) await api.logoutContributor(sessionToken);
    } catch {
      // Local cleanup still happens if the session already expired.
    } finally {
      api.clearAuthTokens();
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(
    async (data: {
      name?: string;
      github?: string;
      bio?: string;
      avatarUrl?: string;
      avatarMediaId?: string | null;
      expertise?: string[];
    }) => {
      const result = await api.updateMe(data);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const refresh = useCallback(async () => {
    if (!api.getAuthToken()) {
      setUser(null);
      return;
    }
    try {
      const resolved = await api.getMe();
      setUser(resolved);
    } catch {
      api.clearAuthTokens();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isMaintainer: Boolean(user && (user.role === 'admin' || user.role === 'reviewer')),
      login,
      register,
      loginAdmin,
      logout,
      updateProfile,
      refresh,
    }),
    [user, loading, login, register, loginAdmin, logout, updateProfile, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
