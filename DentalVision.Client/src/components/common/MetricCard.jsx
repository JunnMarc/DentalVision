import React from 'react';

export const MetricCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendPositive = true,
  variant = 'primary', // 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple'
  onClick
}) => {
  const variantStyles = {
    primary: { color: '#2563EB' },
    success: { color: '#059669' },
    warning: { color: '#D97706' },
    danger: { color: '#DC2626' },
    info: { color: '#0D9488' },
    purple: { color: '#7C3AED' }
  };

  const style = variantStyles[variant] || variantStyles.primary;

  return (
    <div
      className="card shadow-sm border-0 h-100 bg-white"
      style={{
        borderRadius: '16px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
      }}
      onClick={onClick}
    >
      <div className="card-body metric-card-body text-start">
        <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
          {Icon && <Icon size={22} color={style.color} className="flex-shrink-0" aria-hidden="true" />}
          <h3 className="card-number text-dark ms-auto mb-0">
            {Array.isArray(value) ? value.length : (typeof value === 'object' && value !== null ? (value.length ?? '') : value)}
          </h3>
        </div>
        <div className="small fw-semibold text-dark mb-1">
          {title}
        </div>
        {(subtitle || trend) && (
          <div className="d-flex flex-wrap align-items-center gap-2 text-muted small mt-1">
            {subtitle && <span>{subtitle}</span>}
            {trend && (
              <span className={`card-number ms-auto status-text ${trendPositive ? 'status-green' : 'status-red'}`}>
                {trend}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricCard;
