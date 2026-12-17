import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  // Saqlangan token bo'lsa, foydalanuvchini qayta yuklaymiz
  useEffect(() => {
    if (!tokenStore.get()) return;
    api
      .me()
      .then(setUser)
      .catch((err) => {
        if (err.status === 401) tokenStore.set(null);
      })
      .finally(() => setReady(true));
  }, []);

  const start = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      login: async (body) => start(await api.login(body)),
      register: async (body) => start(await api.register(body)),
      logout: () => {
        tokenStore.set(null);
        setUser(null);
      },
      setRegion: async (code) => {
        const u = await api.setRegion(code);
        setUser(u);
        return u;
      },
    }),
    [user, ready, start]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Kirmagan foydalanuvchini kirish sahifasiga, so'ng shu sahifaga qaytaradi. */
export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="page-head muted">Yuklanmoqda…</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

/** Kirgandan keyin: hudud tanlanmagan bo'lsa avval hudud sahifasiga. */
export const afterAuthPath = (user, next) =>
  user.region ? next || '/' : `/region${next && next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`;

/** Faqat sayt ichidagi manzilga qaytaramiz (ochiq redirect bo'lmasin). */
export const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : '/');
