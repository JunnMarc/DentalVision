export default function PageHeader({ title, subtitle, icon: Icon, actions, children }) {
  return (
    <header className="page-heading">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div className="d-flex align-items-center gap-2">
          {Icon && <span className="page-heading-icon" aria-hidden="true"><Icon size={23} /></span>}
          <div>
            <h1 className="mb-1">{title}</h1>
            {subtitle && <p className="text-muted small mb-0">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="d-flex align-items-center gap-2 flex-wrap">{actions}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </header>
  );
}
