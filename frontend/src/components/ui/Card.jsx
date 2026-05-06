export function Card({ children, className = '', onClick }) {
  const interactive = onClick ? 'cursor-pointer hover:shadow-md hover:border-gray-300 transition-all duration-200' : '';
  return (
    <div className={`card ${interactive} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
}

export function CardBody({ children, className = '' }) {
  return <div className={`card-body ${className}`}>{children}</div>;
}

export function StatCard({ label, value, icon: Icon, color = 'primary', sub }) {
  const colors = {
    primary: { bg: 'bg-primary-50', text: 'text-primary-600', val: 'text-primary-700' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', val: 'text-emerald-700' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-600', val: 'text-amber-700' },
    purple: { bg: 'bg-purple-50', text: 'text-purple-600', val: 'text-purple-700' },
    red: { bg: 'bg-red-50', text: 'text-red-600', val: 'text-red-700' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', val: 'text-blue-700' },
  };
  const c = colors[color] || colors.primary;

  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        {Icon && (
          <div className={`w-12 h-12 rounded-xl ${c.bg} flex items-center justify-center shrink-0`}>
            <Icon className={`w-6 h-6 ${c.text}`} />
          </div>
        )}
        <div>
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className={`text-2xl font-bold ${c.val}`}>{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
      </CardBody>
    </Card>
  );
}
