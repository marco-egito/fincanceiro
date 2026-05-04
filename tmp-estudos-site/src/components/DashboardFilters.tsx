import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { FamilyRepository, FamilyMember } from '../services/db/FamilyRepository';

export interface FilterState {
  month: string; // 'all' or '01', '02', ..., '12'
  year: string;  // e.g. '2026'
  users: string[]; // array de UIDs selecionados
}

interface DashboardFiltersProps {
  onFilterChange: (filters: FilterState) => void;
}

export const DashboardFilters = ({ onFilterChange }: DashboardFiltersProps) => {
  const { currentUser } = useAuth();
  
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);

  // States independentes
  const [selectedMonth, setSelectedMonth] = useState('all'); // Padrão "Todos"
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedUserMode, setSelectedUserMode] = useState('all'); // 'all' ou 'uid_especifico'

  // Anos disponíveis (ex: de 2 anos atrás até 2 anos na frente)
  const currentY = new Date().getFullYear();
  const availableYears = [currentY - 1, currentY, currentY + 1].map(String);

  const months = [
    { val: 'all', label: 'Todos os Meses' },
    { val: '01', label: 'Janeiro' },
    { val: '02', label: 'Fevereiro' },
    { val: '03', label: 'Março' },
    { val: '04', label: 'Abril' },
    { val: '05', label: 'Maio' },
    { val: '06', label: 'Junho' },
    { val: '07', label: 'Julho' },
    { val: '08', label: 'Agosto' },
    { val: '09', label: 'Setembro' },
    { val: '10', label: 'Outubro' },
    { val: '11', label: 'Novembro' },
    { val: '12', label: 'Dezembro' }
  ];

  useEffect(() => {
    if (!currentUser) return;
    const fetchFam = async () => {
       const repo = new FamilyRepository(currentUser.uid);
       const mems = await repo.getConnectedMembersDetails();
       // Filtra e mantém os ativos e o eu
       setMembers(mems.filter(m => m.status === 'me' || m.status === 'ativo'));
       setLoadingMembers(false);
    };
    fetchFam();
  }, [currentUser]);

  useEffect(() => {
    // Quando qualquer campo (Mes, Ano, User) muda, disparamos a unificação pro Pai
    if (!currentUser) return;
    
    // Resolve Arrays of UIDs
    let targetUsers = [currentUser.uid];
    if (selectedUserMode === 'all') {
      if (members.length > 0) {
        targetUsers = members.map(m => m.uid);
      }
    } else {
      targetUsers = [selectedUserMode];
    }

    onFilterChange({
      month: selectedMonth,
      year: selectedYear,
      users: targetUsers
    });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, selectedYear, selectedUserMode, members]);

  return (
    <div className="flex flex-wrap gap-2 w-full items-center justify-end">
      
      {/* 1. MÊS */}
      <select 
        value={selectedMonth}
        onChange={(e) => setSelectedMonth(e.target.value)}
        className="w-full md:w-auto max-w-full truncate bg-white/80 backdrop-blur-md border border-slate-200 text-slate-600 font-bold px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer text-sm shadow-sm"
      >
        {months.map(m => (
          <option key={m.val} value={m.val}>{m.label}</option>
        ))}
      </select>

      {/* 2. ANO */}
      <select 
        value={selectedYear}
        onChange={(e) => setSelectedYear(e.target.value)}
        className="w-full md:w-auto max-w-full truncate bg-white/80 backdrop-blur-md border border-slate-200 text-slate-600 font-bold px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer text-sm shadow-sm"
      >
        {availableYears.map(y => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>

      {/* 3. USUÁRIOS/Membros */}
      <select 
        value={selectedUserMode}
        onChange={(e) => setSelectedUserMode(e.target.value)}
        disabled={loadingMembers}
        className="w-full md:w-auto max-w-full truncate bg-white/80 backdrop-blur-md border border-slate-200 text-slate-600 font-bold px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer text-sm shadow-sm disabled:opacity-50"
      >
        {loadingMembers ? (
          <option>Carregando membros...</option>
        ) : (
          <>
            <option value="all">Todas as Contas (Família)</option>
            {members.map(m => (
              <option key={m.uid} value={m.uid}>{m.name} ({m.role})</option>
            ))}
          </>
        )}
      </select>
      
    </div>
  );
}
