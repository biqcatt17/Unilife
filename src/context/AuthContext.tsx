"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { UserProfile } from "@/types";

interface AuthContextType {
  user:           User | null;
  profile:        UserProfile | null;
  loading:        boolean;
  logout:         () => Promise<void>;
  refetchProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user:           null,
  profile:        null,
  loading:        true,
  logout:         async () => {},
  refetchProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user,    setUser]    = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileRequest = useRef(0);

  const fetchProfile = async (firebaseUser: User): Promise<UserProfile | null> => {
    const snap = await getDoc(doc(db, "users", firebaseUser.uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      const request = ++profileRequest.current;
      setUser(firebaseUser);
      setProfile(null);
      setLoading(true);

      try {
        const nextProfile = firebaseUser ? await fetchProfile(firebaseUser) : null;
        if (request === profileRequest.current) setProfile(nextProfile);
      } catch {
        if (request === profileRequest.current) setProfile(null);
      } finally {
        if (request === profileRequest.current) setLoading(false);
      }
    });
    return () => {
      profileRequest.current += 1;
      unsub();
    };
  }, []);

  const refetchProfile = async () => {
    const request = ++profileRequest.current;
    if (!user) {
      setProfile(null);
      return;
    }
    try {
      const nextProfile = await fetchProfile(user);
      if (request === profileRequest.current && auth.currentUser?.uid === user.uid) {
        setProfile(nextProfile);
      }
    } catch {
      if (request === profileRequest.current && auth.currentUser?.uid === user.uid) {
        setProfile(null);
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, logout, refetchProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
