import { CheckCircle2, CircleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Toast = { id: number; msg: string; err: boolean };
const Ctx = createContext<(msg: string, err?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((msg: string, err = false) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, msg, err }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), err ? 4500 : 2600);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`flex animate-sheet items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-pop ${t.err ? "bg-[#9a0f27]" : "bg-[#22140f]"}`}>
            {t.err ? <CircleAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
