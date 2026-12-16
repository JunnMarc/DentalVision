import React, { useState } from 'react';
import api from '../../services/api';
import PatientDialog, { PatientCancel } from './PatientDialog';

export const PatientBookingModal = ({
  onClose,
  profile,
  dentists = [],
  onSuccess
}) => {
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [formData, setFormData] = useState({
    dentistId: dentists[0]?.id || '',
    apptDate: '',
    apptTime: '09:00',
    apptReason: 'Routine Checkup & Prophylaxis',
    phone: profile?.phone === '0000000000' ? '' : (profile?.phone || '')
  });

  const getTodayDateString = () => {
    return new Date().toISOString().split('T')[0];
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setErrorMessage('');
    setShowConfirm(true);
  };

  const handleConfirmSubmit = async () => {
    if (!profile) return;
    setSubmitting(true);
    setErrorMessage('');

    try {
      // Sync phone if provided
      const finalPhone = formData.phone || profile.phone;
      if (finalPhone && finalPhone !== profile.phone) {
        await api.post('/patients/my-profile', {
          firstName: profile.firstName,
          lastName: profile.lastName,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          phone: finalPhone,
          email: profile.email,
          address: profile.address || '',
          medicalHistory: profile.medicalHistory,
          allergies: profile.allergies,
          emergencyContactName: profile.emergencyContactName,
          emergencyContactPhone: profile.emergencyContactPhone,
          isProfileCompleted: profile.isProfileCompleted
        });
      }

      const payload = {
        patientId: profile.id,
        dentistId: parseInt(formData.dentistId),
        appointmentDate: `${formData.apptDate}T${formData.apptTime}:00`,
        reason: formData.apptReason || 'Routine checkup',
        notes: 'Booked via Patient Self-Service Portal',
        status: 4 // Pending Request
      };

      await api.post('/appointments', payload);

      if (onSuccess) onSuccess();
      setShowConfirm(false);
      onClose();
    } catch (err) {
      console.error("Error submitting appointment request:", err);
      setErrorMessage(err.response?.data?.message || "Failed to submit booking request. Please check inputs.");
      setShowConfirm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDentistName = dentists.find(d => String(d.id) === String(formData.dentistId))?.name || 'Selected Clinician';

  return (
    <PatientDialog title={showConfirm ? 'Confirm appointment' : 'Book consultation'}
      onClose={showConfirm ? () => setShowConfirm(false) : onClose} busy={submitting}>
      {showConfirm ? (
        <>
          <dl className="record-details">
            <div><dt>Clinician</dt><dd>{selectedDentistName}</dd></div>
            <div><dt>Date</dt><dd>{formData.apptDate}</dd></div>
            <div><dt>Time</dt><dd>{formData.apptTime}</dd></div>
            <div><dt>Phone</dt><dd>{formData.phone}</dd></div>
            <div><dt>Reason for visit</dt><dd>{formData.apptReason}</dd></div>
          </dl>
          <footer className="patient-actions">
            <button type="button" className="btn btn-outline-secondary" disabled={submitting}
              onClick={() => setShowConfirm(false)}>Edit</button>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={handleConfirmSubmit}>
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </footer>
        </>
      ) : (
        <form onSubmit={handleFormSubmit}>
          <div className="patient-fields">
            <label className="wide">Clinician
              <select className="form-select" value={formData.dentistId}
                onChange={event => setFormData({ ...formData, dentistId: event.target.value })} required>
                {dentists.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label>Preferred date
              <input type="date" className="form-control" min={getTodayDateString()} value={formData.apptDate}
                onChange={event => setFormData({ ...formData, apptDate: event.target.value })} required />
            </label>
            <label>Preferred time
              <input type="time" className="form-control" value={formData.apptTime}
                onChange={event => setFormData({ ...formData, apptTime: event.target.value })} required />
            </label>
            <label className="wide">Phone number
              <input type="tel" className="form-control" value={formData.phone}
                onChange={event => setFormData({ ...formData, phone: event.target.value })} required />
            </label>
            <label className="wide">Reason for visit
              <input className="form-control" value={formData.apptReason}
                onChange={event => setFormData({ ...formData, apptReason: event.target.value })} required />
            </label>
          </div>
          {errorMessage && <p className="status-red small" role="alert">{errorMessage}</p>}
          <footer className="patient-actions">
            <PatientCancel />
            <button type="submit" className="btn btn-primary">Review request</button>
          </footer>
        </form>
      )}
    </PatientDialog>
  );
};

export default PatientBookingModal;
