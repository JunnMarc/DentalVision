import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  FiActivity, FiCalendar, FiCamera, FiChevronsLeft, FiClipboard, FiCreditCard, FiFileText,
  FiGrid, FiLogOut, FiMenu, FiSettings, FiUsers
} from 'react-icons/fi';
import PortalNotifications from '../components/common/PortalNotifications';

const AppLayout = ({ children }) => {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(() => sessionStorage.getItem('dentalvision.sidebarCollapsed') === 'true');
  const [isMobile, setIsMobile] = React.useState(() => window.matchMedia('(max-width: 768px)').matches);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia('(max-width: 768px)');
    const update = (event) => setIsMobile(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);


  React.useEffect(() => {
    if (user?.themeColor) {
      document.documentElement.style.setProperty('--secondary-color', user.themeColor);
      document.documentElement.style.setProperty('--secondary-hover', user.themeColor);
      document.documentElement.style.setProperty('--primary-color', user.themeColor);
      document.documentElement.style.setProperty('--primary-hover', user.themeColor);
    } else {
      document.documentElement.style.removeProperty('--secondary-color');
      document.documentElement.style.removeProperty('--secondary-hover');
      document.documentElement.style.removeProperty('--primary-color');
      document.documentElement.style.removeProperty('--primary-hover');
    }
  }, [user]);

  const handleLogoutClick = (e) => {
    e.preventDefault();
    setShowLogoutConfirm(true);
  };

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    navigate('/login');
  };

  const getRoleName = () => {
    if (!user) return '';
    const roleMap = { 1: "Administrator", 2: "Dentist", 3: "Dental Staff", 4: "Patient", 5: "SuperAdministrator" };
    return typeof user.role === 'number' ? roleMap[user.role] : user.role;
  };

  const menuItems = hasRole(['SuperAdministrator'])
    ? [
        { path: '/dashboard', label: 'SaaS Dashboard', icon: <FiGrid />, roles: ['SuperAdministrator'] },
        { path: '/logs', label: 'System Audit Logs', icon: <FiClipboard />, roles: ['SuperAdministrator'] },
        { path: '/settings', label: 'Platform Settings', icon: <FiSettings />, roles: ['SuperAdministrator'] }
      ]
    : [
        { path: '/dashboard', label: 'Dashboard', icon: <FiGrid />, roles: ['Administrator', 'Dentist', 'Dental Staff'] },
        { path: '/consultation', label: 'Clinical Workspace', icon: <FiActivity />, roles: ['Dentist'] },
        { path: '/patients', label: 'Patients', icon: <FiUsers />, roles: ['Administrator', 'Dentist', 'Dental Staff'] },
        { path: '/appointments', label: 'Appointments', icon: <FiCalendar />, roles: ['Administrator', 'Dentist', 'Dental Staff'] },
        { path: '/billing', label: 'Billing & Payments', icon: <FiCreditCard />, roles: ['Administrator', 'Dental Staff'] },
        { path: '/plaque/upload', label: 'Plaque Scan Upload', icon: <FiCamera />, roles: ['Dentist'] },
        { path: '/reports', label: 'Clinical Reports', icon: <FiFileText />, roles: ['Administrator', 'Dentist'] },
        { path: '/users', label: 'Staff Accounts', icon: <FiUsers />, roles: ['Administrator'] },
        { path: '/logs', label: 'Audit Logs', icon: <FiClipboard />, roles: ['Administrator'] },
        { path: '/settings', label: 'Clinic Settings', icon: <FiSettings />, roles: ['Administrator'] }
      ];

  const expanded = isMobile ? mobileOpen : !collapsed;
  const sidebarAction = expanded ? 'Collapse sidebar' : 'Expand sidebar';

  function toggleSidebar() {
    if (isMobile) {
      setMobileOpen(!mobileOpen);
    } else {
      setCollapsed(!collapsed);
      sessionStorage.setItem('dentalvision.sidebarCollapsed', String(!collapsed));
    }
  }

  return (
    <div className={`app-container ${isMobile ? (mobileOpen ? '' : 'sidebar-mobile-closed') : (collapsed ? 'sidebar-collapsed' : '')}`}>
      <aside className="sidebar">
        <div className="sidebar-header">
          <Link to="/dashboard" className="sidebar-brand" aria-label="DentalVision portal">
            <img src={import.meta.env.BASE_URL + 'dentalvision-icon.png'} alt="" width={32} height={32} />
            <span className="sidebar-label">DentalVision</span>
          </Link>
          <button type="button" className="portal-icon-button" title={sidebarAction} aria-label={sidebarAction}
            aria-controls="portal-navigation" aria-expanded={expanded} onClick={toggleSidebar}>
            {expanded ? <FiChevronsLeft size={20} aria-hidden="true" /> : <FiMenu size={20} aria-hidden="true" />}
          </button>
        </div>

        <nav className="sidebar-nav" id="portal-navigation" aria-label="Portal modules">
          {menuItems
            .filter(item => hasRole(item.roles))
            .filter(item => {
              if (item.path === '/billing' && user && user.enableBilling === false) return false;
              if (item.path === '/reports' && user && user.enableReports === false) return false;
              return true;
            })
            .map(item => (
              <NavLink key={item.path} to={item.path} className="sidebar-module" title={item.label} aria-label={item.label}
                onClick={() => setMobileOpen(false)}>
                <span className="sidebar-module-icon" aria-hidden="true">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </NavLink>
            ))}
        </nav>

        <div className="sidebar-footer">
          <button type="button" onClick={handleLogoutClick} className="btn btn-link nav-item-link border-0 text-danger"
            title="Sign out" aria-label="Sign out">
            <FiLogOut size={17} aria-hidden="true" />
            <span className="sidebar-label">Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="app-header">
          <h5 className="portal-title">DentalVision Portal</h5>
          <div className="portal-tools">
            {!hasRole(['SuperAdministrator']) && <PortalNotifications />}
            <div className="portal-profile">
              <strong>{user?.firstName} {user?.lastName}</strong>
              <small>{getRoleName()}</small>
            </div>
          </div>
        </header>

        <div className="page-container">
          <div className="animate-fade-in">
            {children}
          </div>
        </div>
      </main>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="modal show d-block animate-fade-in" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1100 }}>
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '380px' }}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px', overflow: 'hidden' }}>
              <div className="modal-body p-4 text-center">
                <div className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3" style={{ width: '40px', height: '40px', color: '#b4232c' }}>
                  <FiLogOut size={24} aria-hidden="true" />
                </div>
                <h5 className="font-weight-bold text-dark mb-2">Confirm Sign Out</h5>
                <p className="text-muted small mb-0">Are you sure you want to log out of your account?</p>
              </div>
              <div className="modal-footer bg-light border-0 justify-content-center py-3">
                <button type="button" className="btn btn-sm btn-outline-secondary px-4 me-2" onClick={() => setShowLogoutConfirm(false)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-sm btn-danger px-4 text-white" onClick={handleConfirmLogout}>
                  Yes, Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppLayout;
