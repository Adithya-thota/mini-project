import { createContext, useContext, useEffect, useState } from 'react';
import { observeAuth } from '../services/authService';
import { firebaseReady } from '../firebase/client';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(firebaseReady);
  useEffect(() => {
    if (!firebaseReady) return undefined;
    return observeAuth((nextUser) => { setUser(nextUser); setLoading(false); }, () => setLoading(false));
  }, []);
  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
