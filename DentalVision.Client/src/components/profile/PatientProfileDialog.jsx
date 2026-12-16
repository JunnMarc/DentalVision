import { useState } from 'react';
import api from '../../services/api';
import PatientDialog, { PatientCancel } from './PatientDialog';
import PatientPhoto from './PatientPhoto';
import LockedProfileOverlay from './LockedProfileOverlay';

function profileFields(profile) {
  return {
    firstName: profile.firstName || '',
    lastName: profile.lastName || '',
    dateOfBirth: profile.dateOfBirth?.split('T')[0] || '',
    gender: profile.gender || '',
    phone: profile.phone === '0000000000' ? '' : profile.phone || '',
    address: profile.address || '',
    allergies: profile.allergies || '',
    medicalHistory: profile.medicalHistory || '',
    emergencyContactName: profile.emergencyContactName || '',
    emergencyContactPhone: profile.emergencyContactPhone || ''
  };
}

export default function PatientProfileDialog({
  profile, accountPhoto, unlocked, pending, unavailable, onBook, onClose, onSaved
}) {
  const [fields, setFields] = useState(() => profileFields(profile));
  const [medical, setMedical] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function field(name) {
    return {
      name,
      className: 'form-control',
      value: fields[name],
      onChange: event => setFields({ ...fields, [name]: event.target.value })
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (!fields.firstName.trim() || !fields.lastName.trim()) {
      setMedical(false);
      setError('Enter your first and last names.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/patients/my-profile', {
        ...fields, firstName: fields.firstName.trim(), lastName: fields.lastName.trim(),
        email: profile.email, dateOfBirth: fields.dateOfBirth || null,
        isProfileCompleted: profile.isProfileCompleted
      });
      onSaved(data);
    } catch {
      setError('Could not save your changes. Review your information and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PatientDialog title={editingPhoto ? 'Profile photo' : 'My Profile'} onClose={onClose} busy={busy}>
      <PatientPhoto accountPhoto={accountPhoto} profile={profile} onEditing={setEditingPhoto} onBusy={setBusy} />
      {!editingPhoto && unavailable && <p role="alert">Personal details are unavailable until your appointments load. Close your profile and retry.</p>}
      {!editingPhoto && !unlocked && !unavailable && (
        <LockedProfileOverlay hasPendingAppointment={pending} onBookClick={onBook} />
      )}
      {!editingPhoto && unlocked && (
        <form onSubmit={submit}>
          <div className="profile-switch" role="group" aria-label="Profile sections">
            <button type="button" aria-pressed={!medical} onClick={() => setMedical(false)}>Personal details</button>
            <button type="button" aria-pressed={medical} onClick={() => setMedical(true)}
              aria-label="Medical and emergency details">Medical<span> &amp; emergency</span></button>
          </div>
          <fieldset key={medical ? 'medical' : 'personal'} className="patient-fields" disabled={busy}>
            {medical ? (
              <>
                <label className="wide">Known allergies<textarea {...field('allergies')} rows={2} /></label>
                <label className="wide">Medical history<textarea {...field('medicalHistory')} rows={2} /></label>
                <label>Emergency contact<input {...field('emergencyContactName')} /></label>
                <label>Emergency phone<input type="tel" {...field('emergencyContactPhone')} /></label>
              </>
            ) : (
              <>
                <label>First name<input {...field('firstName')} required autoComplete="given-name" /></label>
                <label>Last name<input {...field('lastName')} required autoComplete="family-name" /></label>
                <label>Date of birth<input {...field('dateOfBirth')} type="date" autoComplete="bday" /></label>
                <label>Gender
                  <select {...field('gender')} className="form-select">
                    <option value="">Select</option>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </label>
                <label className="wide">Phone number<input {...field('phone')} type="tel" autoComplete="tel" /></label>
                <label className="wide">Home address<input {...field('address')} autoComplete="street-address" /></label>
              </>
            )}
          </fieldset>
          {error && <p className="status-red small" role="alert">{error}</p>}
          <footer className="patient-actions">
            <PatientCancel disabled={busy} />
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </footer>
        </form>
      )}
    </PatientDialog>
  );
}
