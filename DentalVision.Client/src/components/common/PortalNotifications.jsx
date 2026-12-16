import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import api from '../../services/api';

export default function PortalNotifications({ isPatient, onViewAppointments }) {
  const panel = useRef(null);
  const [notice, setNotice] = useState('Checking appointment updates…');

  async function load(event) {
    if (!event.currentTarget.open) return;
    setNotice('Checking appointment updates…');
    try {
      const { data } = await api.get(isPatient ? '/appointments/my-appointments' : '/appointments');
      const pending = data.filter(item => item.status === 4 || item.status === 'Requested').length;
      setNotice(pending
        ? pending + (pending === 1 ? ' appointment is' : ' appointments are') + ' awaiting confirmation.'
        : 'No appointments are awaiting confirmation.');
    } catch {
      setNotice('Appointment updates are temporarily unavailable.');
    }
  }

  return (
    <details ref={panel} className="portal-notifications" onToggle={load}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          panel.current.open = false;
          panel.current.querySelector('summary').focus();
        }
      }}>
      <summary className="portal-icon-button" aria-label="Appointment notifications" title="Appointment notifications">
        <FiBell size={19} aria-hidden="true" />
      </summary>
      <section className="portal-notifications-panel" aria-label="Appointment notifications">
        <h2>Appointment notifications</h2>
        <p role="status">{notice}</p>
        <Link to={isPatient ? '/my-profile' : '/appointments'} onClick={() => {
          panel.current.open = false;
          onViewAppointments?.();
        }}>View appointments</Link>
      </section>
    </details>
  );
}
