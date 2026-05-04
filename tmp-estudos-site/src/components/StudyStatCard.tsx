interface StudyStatCardProps {
  title: string;
  value: string;
  helper: string;
  icon: string;
  iconColor: string;
  iconRing: string;
  iconBg: string;
}

export const StudyStatCard = ({
  title,
  value,
  helper,
  icon,
  iconColor,
  iconRing,
  iconBg,
}: StudyStatCardProps) => (
  <div className="bg-white rounded-[24px] p-6 shadow-sm border border-slate-100 flex flex-col justify-between min-h-[152px] relative overflow-hidden group hover:shadow-md transition-all duration-300">
    <div className={`absolute -right-8 -top-8 w-32 h-32 rounded-full opacity-[0.05] ${iconBg}`}></div>
    <div className="flex justify-between items-start gap-4 z-10">
      <div className="min-w-0">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{title}</p>
        <h3 className="text-2xl lg:text-3xl font-black text-slate-800 tracking-tight">{value}</h3>
      </div>
      <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center shadow-sm ring-4 ${iconBg} ${iconRing}`}>
        <i className={`fa-solid ${icon} ${iconColor} text-lg`}></i>
      </div>
    </div>
    <p className="text-xs font-bold text-slate-400 z-10 mt-4">{helper}</p>
  </div>
);
