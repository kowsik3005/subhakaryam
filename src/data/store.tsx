import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Collection, DB, Role, Settings, TeamMember } from "../domain/types";
import { useToast } from "../ui/toast";
import type { Change, Repository } from "./repository";

interface Store {
  db: DB;
  repo: Repository;
  me: string;
  /** The signed-in team member and their role. Null in older setups: treated as owner. */
  member: TeamMember | null;
  role: Role;
  /** May change events, vendors, tasks. */
  canEdit: boolean;
  /** May record or change money: payments, vendor payments, expenses. */
  canMoney: boolean;
  isOwner: boolean;
  setMe: (name: string) => void;
  /** Optimistic write: the UI updates at once and rolls back if the server refuses. */
  put<C extends Collection>(col: C, rec: DB[C][string], opts?: { quiet?: boolean }): Promise<boolean>;
  remove(col: Collection, id: string): Promise<boolean>;
  saveSettings(s: Settings): Promise<boolean>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ repo, initial, member = null, children }: { repo: Repository; initial: DB; member?: TeamMember | null; children: ReactNode }) {
  const [db, setDb] = useState<DB>(initial);
  const dbRef = useRef(db);
  dbRef.current = db;
  const toast = useToast();
  const [me, setMeState] = useState(() => {
    try {
      return localStorage.getItem("ne-me") || "";
    } catch {
      return "";
    }
  });

  useEffect(
    () =>
      repo.subscribe((c: Change) =>
        setDb((d) => {
          if (c.col === "settings") return { ...d, settings: c.rec };
          const bag = { ...(d[c.col] as Record<string, unknown>) };
          if (c.rec === null) delete bag[c.id];
          else bag[c.id] = c.rec;
          return { ...d, [c.col]: bag };
        }),
      ),
    [repo],
  );

  const apply = (col: Collection, id: string, rec: unknown | null) =>
    setDb((d) => {
      const bag = { ...(d[col] as Record<string, unknown>) };
      if (rec === null) delete bag[id];
      else bag[id] = rec;
      return { ...d, [col]: bag };
    });

  const put = useCallback<Store["put"]>(
    async (col, rec, opts) => {
      const id = (rec as { id: string }).id;
      const prev = (dbRef.current[col] as Record<string, unknown>)[id] ?? null;
      apply(col, id, rec);
      try {
        await repo.put(col, rec);
        if (!opts?.quiet) toast("Saved");
        return true;
      } catch (e) {
        apply(col, id, prev);
        toast(`Could not save: ${(e as Error).message || "try again"}`, true);
        return false;
      }
    },
    [repo, toast],
  );

  const remove = useCallback<Store["remove"]>(
    async (col, id) => {
      const prev = (dbRef.current[col] as Record<string, unknown>)[id] ?? null;
      apply(col, id, null);
      try {
        await repo.remove(col, id);
        return true;
      } catch (e) {
        apply(col, id, prev);
        toast(`Could not delete: ${(e as Error).message}`, true);
        return false;
      }
    },
    [repo, toast],
  );

  const saveSettings = useCallback(
    async (s: Settings) => {
      const prev = dbRef.current.settings;
      setDb((d) => ({ ...d, settings: s }));
      try {
        await repo.saveSettings(s);
        toast("Settings saved");
        return true;
      } catch (e) {
        setDb((d) => ({ ...d, settings: prev }));
        toast(`Could not save: ${(e as Error).message}`, true);
        return false;
      }
    },
    [repo, toast],
  );

  const setMe = useCallback((name: string) => {
    setMeState(name);
    try {
      localStorage.setItem("ne-me", name);
    } catch {
      /* ignore */
    }
  }, []);

  const role: Role = member?.role || "owner";
  const perms = useMemo(
    () => ({ member, role, canEdit: role !== "viewer", canMoney: role === "owner" || role === "manager", isOwner: role === "owner" }),
    [member, role],
  );
  // Default the activity-log name to the team member's name the first time.
  const who = me || member?.name || member?.email?.split("@")[0] || "";
  const value = useMemo(() => ({ db, repo, me: who, setMe, put, remove, saveSettings, ...perms }), [db, repo, who, setMe, put, remove, saveSettings, perms]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
