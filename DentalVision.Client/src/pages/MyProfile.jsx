import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiCamera, FiCheckCircle, FiLogOut, FiUser, FiX } from 'react-icons/fi';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import useDentists from '../hooks/useDentists';
import PortalNotifications from '../components/common/PortalNotifications';
import PatientBookingModal from '../components/profile/PatientBookingModal';
import PatientDialog, { PatientCancel } from '../components/profile/PatientDialog';
import PatientProfileDialog from '../components/profile/PatientProfileDialog';
import PatientRecords from '../components/profile/PatientRecords';
import { PatientAvatar, usePatientPhoto } from '../components/profile/PatientPhoto';
import './MyProfile.css';

const scheduled = visit => [0, 'Scheduled', 'Confirmed'].includes(visit.status);
const completed = visit => [1, 'Completed'].includes(visit.status);

function visitSummary(appointments, pending, unlocked) {
  const next = appointments.filter(visit => scheduled(visit) && new Date(visit.appointmentDate) > new Date())
    .sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate))[0];
  if (next) {
    const when = new Date(next.appointmentDate).toLocaleString('en-PH', {
      month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
    });
    return <>Your next visit is on <strong>{when}</strong>.</>;
  }
  if (pending) return 'Your appointment request is awaiting clinic confirmation.';
  return unlocked ? 'You have no upcoming appointments.' : 'Book your first consultation to get started.';
}

export default function MyProfile() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { dentists, loading: loadingDentists } = useDentists();
  const accountPhoto = usePatientPhoto();
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [refresh, setRefresh] = useState(0);
  const [active, setActive] = useState('appointments');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function load() {
      setLoading(true);
      try {
        const { data } = await api.get('/patients/my-profile', options);
        const [visits, bills] = await Promise.allSettled([
          api.get('/appointments/patient/' + data.id, options),
          api.get('/billing/invoices/patient/' + data.id, options)
        ]);
        if (controller.signal.aborted) return;
        setProfile(data);
        const records = response => Array.isArray(response.value?.data)
          ? response.value.data.filter(row => row.patientId === data.id || !row.patientId) : [];
        setAppointments(records(visits));
        setInvoices(records(bills));
        setErrors({ appointments: visits.status === 'rejected', invoices: bills.status === 'rejected' });
      } catch {
        if (!controller.signal.aborted) setErrors({ profile: true });
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const unlocked = appointments.some(visit => scheduled(visit) || completed(visit));
  const pending = appointments.some(visit => [4, 'Requested'].includes(visit.status));
  const close = () => setDialog(null);
  const retry = () => setRefresh(value => value + 1);

  return (
    <div className="patient-portal">
      <header className="patient-bar">
        <nav className="patient-width" aria-label="Patient navigation">
          <Link to="/my-profile" className="patient-brand" aria-label="DentalVision"
            onClick={() => setActive('appointments')}>
            <img src={import.meta.env.BASE_URL + 'dentalvision-icon.png'} alt="" width={35} height={35} />
            DentalVision
          </Link>
          <div className="patient-tools">
            <PortalNotifications isPatient onViewAppointments={() => setActive('appointments')} />
            <button type="button" className="patient-account" onClick={() => setDialog('profile')}
              title="My Profile" aria-label="My Profile" aria-haspopup="dialog" disabled={!profile || loading || errors.profile}>
              <FiUser size={19} aria-hidden="true" />
              <span>My Profile</span>
            </button>
            <button type="button" className="patient-signout" title="Sign out" aria-label="Sign out"
              aria-haspopup="dialog" onClick={() => setDialog('logout')}>
              <FiLogOut size={18} aria-hidden="true" /> <span>Sign out</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="patient-width patient-main">
        {loading ? (
          <div className="record-empty" role="status"><span className="spinner-border spinner-border-sm" />Loading your records…</div>
        ) : errors.profile ? (
          <div className="record-empty" role="alert">
            <strong>Could not load your patient profile.</strong>
            <button type="button" className="btn btn-outline-primary" onClick={retry}>Try again</button>
          </div>
        ) : (
          <>
            <div className="patient-welcome">
              <button type="button" className="welcome-photo" onClick={() => setDialog('profile')}
                aria-label="Manage profile photo" title="Manage profile photo" aria-haspopup="dialog">
                <PatientAvatar src={accountPhoto.photo} profile={profile} />
                <span className="welcome-camera"><FiCamera size={16} aria-hidden="true" /></span>
              </button>
              <div>
                <h1>Welcome{unlocked ? ' back' : ''}, {profile.firstName || 'Patient'}!</h1>
                <p>{errors.appointments ? 'Your appointment schedule is unavailable.' : visitSummary(appointments, pending, unlocked)}</p>
              </div>
            </div>
            <PatientRecords appointments={appointments} invoices={invoices} active={active}
              onChange={setActive} errors={errors} onRetry={retry}
              onBook={() => setDialog('booking')} loadingDentists={loadingDentists} />
          </>
        )}
      </main>

      {notice && (
        <div className="patient-notice" role="status"><FiCheckCircle />{notice}
          <button type="button" className="portal-icon-button" onClick={() => setNotice('')} aria-label="Dismiss" title="Dismiss"><FiX /></button>
        </div>
      )}
      {dialog === 'profile' && (
        <PatientProfileDialog profile={profile} accountPhoto={accountPhoto} unlocked={unlocked} pending={pending} unavailable={errors.appointments}
          onBook={() => setDialog('booking')} onClose={close}
          onSaved={updated => { setProfile(updated); close(); setNotice('Profile updated.'); }} />
      )}
      {dialog === 'booking' && (
        <PatientBookingModal onClose={close} profile={profile} dentists={dentists}
          onSuccess={() => {
            setActive('appointments');
            retry();
            setNotice('Appointment requested. The clinic will confirm your time.');
          }} />
      )}
      {dialog === 'logout' && (
        <PatientDialog title="Sign out" onClose={close}>
          <p>Sign out of your DentalVision account?</p>
          <footer className="patient-actions">
            <PatientCancel />
            <button type="button" className="btn btn-danger"
              onClick={() => { logout(); navigate('/login', { replace: true }); }}>Sign out</button>
          </footer>
        </PatientDialog>
      )}
    </div>
  );
}
