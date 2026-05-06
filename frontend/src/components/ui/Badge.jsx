const variants = {
  primary: 'badge-primary',
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
  gray: 'badge bg-gray-100 text-gray-700',
  purple: 'badge bg-purple-50 text-purple-700',
  blue: 'badge bg-blue-50 text-blue-700',
  orange: 'badge bg-orange-50 text-orange-700',
};

export function Badge({ children, variant = 'gray', className = '' }) {
  return (
    <span className={`${variants[variant] || variants.gray} ${className}`}>
      {children}
    </span>
  );
}

export function StateBadge({ state }) {
  const map = {
    created: { label: 'Created', variant: 'blue' },
    reinforced: { label: 'Reinforced', variant: 'success' },
    contradicted: { label: 'Contradicted', variant: 'danger' },
    superseded: { label: 'Superseded', variant: 'warning' },
    resolved: { label: 'Resolved', variant: 'gray' },
  };
  const config = map[state] || { label: state, variant: 'gray' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function EntityTypeBadge({ type }) {
  const map = {
    concept: { label: 'Concept', variant: 'blue' },
    technique: { label: 'Technique', variant: 'purple' },
    system: { label: 'System', variant: 'primary' },
    organization: { label: 'Org', variant: 'success' },
    person: { label: 'Person', variant: 'orange' },
  };
  const config = map[type] || { label: type, variant: 'gray' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
