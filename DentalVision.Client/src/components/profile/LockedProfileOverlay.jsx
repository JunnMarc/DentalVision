import { FiClock, FiLock } from 'react-icons/fi';

export default function LockedProfileOverlay({ hasPendingAppointment, onBookClick }) {
  return (
    <div className="patient-lock">
      {hasPendingAppointment ? <FiClock aria-hidden="true" /> : <FiLock aria-hidden="true" />}
      <div>
        <strong>{hasPendingAppointment ? 'Awaiting confirmation' : 'Book your first consultation'}</strong>
        <p>Personal and medical details become available when the clinic confirms your appointment.</p>
        {!hasPendingAppointment && (
          <button type="button" className="btn btn-primary" onClick={onBookClick}>Book consultation</button>
        )}
      </div>
    </div>
  );
}
