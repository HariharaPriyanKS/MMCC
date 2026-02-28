"use client";

import { onAuthStateChanged, getIdTokenResult, User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "./firebaseClient";
import type { Role } from "./roles";

export type AuthState = {
  user: User | null;
  role: Role | null;
  loading: boolean;
};

export function useAuth() {
  const [state, setState] = useState<AuthState>({ user: null, role: null, loading: true });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, role: null, loading: false });
        return;
      }
      const token = await getIdTokenResult(user, true);
      const role = (token.claims.role as Role | undefined) ?? null;
      setState({ user, role, loading: false });
    });
    return () => unsubscribe();
  }, []);

  return state;
}
