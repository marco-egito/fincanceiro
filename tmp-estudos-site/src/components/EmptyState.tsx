interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
}

export const EmptyState = ({ icon, title, description }: EmptyStateProps) => (
  <div className="bg-white border border-dashed border-slate-200 rounded-[24px] p-10 text-center">
    <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 mx-auto mb-4 flex items-center justify-center">
      <i className={`fa-solid ${icon} text-2xl`}></i>
    </div>
    <h3 className="text-lg font-black text-slate-800 mb-2">{title}</h3>
    <p className="text-sm text-slate-500 max-w-md mx-auto">{description}</p>
  </div>
);
