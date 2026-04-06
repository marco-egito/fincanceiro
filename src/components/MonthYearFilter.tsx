import { useState, useEffect } from 'react';

interface MonthYearFilterProps {
  onPeriodChange: (startStr: string, endStr: string) => void;
  className?: string;
}

export const MonthYearFilter = ({ onPeriodChange, className = '' }: MonthYearFilterProps) => {
  const [options, setOptions] = useState<{ label: string, year: number, monthIndex: number }[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    // Generate last 24 months dynamically
    const formatter = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
    const now = new Date();
    const result = [];
    
    for(let i=0; i<24; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthName = formatter.format(d);
        result.push({
            label: `${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${d.getFullYear()}`,
            year: d.getFullYear(),
            monthIndex: d.getMonth()
        });
    }
    
    setOptions(result);
    // Trigger initial on mount
    triggerChange(result[0]);
  }, []);

  const triggerChange = (option: {year: number, monthIndex: number}) => {
     const dataStart = new Date(option.year, option.monthIndex, 1);
     const dataEnd = new Date(option.year, option.monthIndex + 1, 0); // Last day of month
     
     // Need to adjust to local timezone string format YYYY-MM-DD reliably
     const formatString = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
     };

     onPeriodChange(formatString(dataStart), formatString(dataEnd));
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
     const idx = Number(e.target.value);
     setSelectedIndex(idx);
     triggerChange(options[idx]);
  };

  if (options.length === 0) return null;

  return (
    <select 
       value={selectedIndex} 
       onChange={handleChange}
       className={`bg-slate-50 border border-slate-200 text-slate-600 font-bold px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer ${className}`}
    >
       {options.map((opt, idx) => (
          <option key={idx} value={idx}>{opt.label}</option>
       ))}
    </select>
  );
};
