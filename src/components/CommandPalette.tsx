import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon: string;
  action: () => void;
  keywords?: string[];
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette = ({ isOpen, onClose }: CommandPaletteProps) => {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const commands: CommandItem[] = [
    { id: "dashboard", label: "Ir para Dashboard", icon: "fa-chart-pie", action: () => navigate("/dashboard"), keywords: ["home", "inicio"] },
    { id: "receitas", label: "Ir para Receitas", icon: "fa-arrow-up-right-dots", action: () => navigate("/receitas"), keywords: ["ganhos", "entradas"] },
    { id: "despesas", label: "Ir para Despesas", icon: "fa-file-invoice-dollar", action: () => navigate("/despesas"), keywords: ["gastos", "contas"] },
    { id: "investimentos", label: "Ir para Investimentos", icon: "fa-chart-line", action: () => navigate("/investimentos"), keywords: ["aportes", "carteira"] },
    { id: "cartoes", label: "Ir para Cartões", icon: "fa-credit-card", action: () => navigate("/cartoes"), keywords: ["credito", "fatura"] },
    { id: "configuracoes", label: "Ir para Configurações", icon: "fa-sliders", action: () => navigate("/configuracoes"), keywords: ["ajustes"] },
    { id: "new-receita", label: "Nova Receita", description: "Lançar nova receita", icon: "fa-plus", action: () => { navigate("/receitas?action=new"); onClose(); }, keywords: ["registrar", "adicionar"] },
    { id: "new-despesa", label: "Nova Despesa", description: "Lançar nova despesa", icon: "fa-minus", action: () => { navigate("/despesas?action=new"); onClose(); }, keywords: ["registrar", "adicionar"] },
  ];

  const filtered = commands.filter((c) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      c.label.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q) ||
      c.keywords?.some((k) => k.includes(q))
    );
  });

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const execute = useCallback((item: CommandItem) => {
    item.action();
    onClose();
  }, [onClose]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
      if (e.key === "Enter" && filtered[selected]) execute(filtered[selected]);
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, filtered, selected, execute, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-start justify-center pt-24 px-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-[24px] shadow-2xl overflow-hidden animate-in zoom-in-95 slide-in-from-top-4 duration-200 border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <i className="fa-solid fa-search text-slate-400"></i>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar página, ação..."
            className="flex-1 text-slate-700 dark:text-slate-200 font-semibold bg-transparent outline-none text-lg placeholder:text-slate-300 dark:placeholder:text-slate-600"
          />
          <kbd className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <i className="fa-solid fa-face-meh text-2xl mb-2 block"></i>
              <p className="text-sm font-bold">Nenhum resultado encontrado</p>
            </div>
          ) : (
            filtered.map((item, i) => (
              <button
                key={item.id}
                onClick={() => execute(item)}
                onMouseEnter={() => setSelected(i)}
                className={`w-full flex items-center gap-4 px-5 py-3 text-left transition-colors ${selected === i ? 'bg-slate-50 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${selected === i ? 'bg-[#2A3B4E] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                  <i className={`fa-solid ${item.icon} text-sm`}></i>
                </div>
                <div className="min-w-0">
                  <div className={`font-black truncate ${selected === i ? 'text-[#2A3B4E] dark:text-white' : 'text-slate-800 dark:text-slate-300'}`}>{item.label}</div>
                  {item.description && <div className="text-xs text-slate-400 dark:text-slate-500 truncate">{item.description}</div>}
                </div>
                {selected === i && (
                  <kbd className="ml-auto shrink-0 px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-black">↵</kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
