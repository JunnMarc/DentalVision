import { useEffect, useRef, useState } from 'react';
import { FiCamera, FiTrash2, FiUpload } from 'react-icons/fi';
import api from '../../services/api';

const photoPath = '/patients/my-profile/photo';
const size = 384;

export function usePatientPhoto() {
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    api.get(photoPath, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted && data?.size) setPhoto(URL.createObjectURL(data));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Your profile photo could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  async function save(blob) {
    if (blob) {
      const form = new FormData();
      form.append('photo', blob, 'profile.jpg');
      const { data } = await api.put(photoPath, form, { responseType: 'blob' });
      setPhoto(URL.createObjectURL(data));
    } else {
      await api.delete(photoPath);
      setPhoto(null);
    }
    setError('');
  }

  return { photo, loading, error, save };
}

export function PatientAvatar({ src, profile }) {
  const initials = [profile?.firstName, profile?.lastName].map(name => name?.trim()[0]).join('');
  return (
    <span className="patient-avatar" aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials.toUpperCase() || 'P'}
    </span>
  );
}

const centered = { x: 0, y: 0, zoom: 1 };

// Offsets are measured in canvas pixels, independent of the displayed size.
function constrain(image, position) {
  const scale = size * position.zoom / Math.min(image.width, image.height);
  const clamp = (offset, length) => {
    const limit = Math.max(0, (length * scale - size) / 2);
    return Math.max(-limit, Math.min(offset, limit));
  };
  return { x: clamp(position.x, image.width), y: clamp(position.y, image.height), zoom: position.zoom };
}

export default function PatientPhoto({ accountPhoto, profile, onEditing, onBusy }) {
  const { photo, loading, error, save } = accountPhoto;
  const [image, setImage] = useState(null);
  const [position, setPosition] = useState(centered);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const input = useRef(null);
  const canvas = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    if (!image) return;
    const ctx = canvas.current.getContext('2d');
    const scale = size * position.zoom / Math.min(image.width, image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (size - width) / 2 + position.x, (size - height) / 2 + position.y, width, height);
  }, [image, position]);

  function reset() {
    setImage(null);
    setRemoving(false);
    setFailure('');
    onEditing(false);
  }

  async function openImage(file) {
    setMessage('');
    setFailure('');
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)) {
      setFailure('Use a JPG, PNG, or WebP image up to 8 MB.');
      return;
    }
    const url = file ? URL.createObjectURL(file) : photo;
    try {
      const source = new Image();
      source.src = url;
      await source.decode();
      setPosition(centered);
      setImage(source);
      onEditing(true);
    } catch {
      setFailure('This image could not be opened. Choose another photo.');
    } finally {
      if (file) URL.revokeObjectURL(url);
    }
  }

  async function apply() {
    setBusy(true);
    onBusy(true);
    setFailure('');
    try {
      if (removing) {
        await save(null);
      } else {
        const blob = await new Promise(resolve => canvas.current.toBlob(resolve, 'image/jpeg', 0.94));
        if (!blob) throw new Error('Image conversion failed');
        await save(blob);
      }
      setMessage(removing ? 'Photo removed.' : 'Photo saved.');
      reset();
    } catch {
      setFailure('Could not update your photo. Please try again.');
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return (
    <section className="patient-photo">
      <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp"
        aria-label="Choose profile photo" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) openImage(file);
        }} />
      {image ? (
        <div className="photo-editor">
          <canvas width={size} height={size} ref={canvas} tabIndex={0}
            aria-label="Position photo with the arrow keys or drag"
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { x: event.clientX, y: event.clientY, position };
            }}
            onPointerMove={event => {
              if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const start = drag.current;
              const ratio = size / event.currentTarget.clientWidth;
              setPosition(constrain(image, {
                ...start.position,
                x: start.position.x + (event.clientX - start.x) * ratio,
                y: start.position.y + (event.clientY - start.y) * ratio
              }));
            }}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={event => {
              const delta = { ArrowUp: [0, -6], ArrowDown: [0, 6], ArrowLeft: [-6, 0], ArrowRight: [6, 0] }[event.key];
              if (!delta) return;
              event.preventDefault();
              setPosition(constrain(image, { ...position, x: position.x + delta[0], y: position.y + delta[1] }));
            }} />
          <p>Drag or use the arrow keys to reposition.</p>
          <label>Zoom
            <input type="range" min="1" max="3" step="0.05" value={position.zoom}
              onChange={event => setPosition(constrain(image, { ...position, zoom: Number(event.target.value) }))} />
          </label>
          <button type="button" className="photo-link" disabled={busy} onClick={() => input.current.click()}>
            <FiUpload /> Choose another photo
          </button>
        </div>
      ) : (
        <div className="patient-identity">
          <PatientAvatar src={photo} profile={profile} />
          <div>
            <strong>{profile.firstName} {profile.lastName}</strong>
            <span>{profile.email}</span>
            <span>{profile.patientCode}</span>
            {!removing && (
              <div className="photo-actions">
                <button type="button" className="photo-link" disabled={loading}
                  onClick={() => photo ? openImage() : input.current.click()}>
                  <FiCamera /> {photo ? 'Edit photo' : 'Add photo'}
                </button>
                {photo && <button type="button" className="photo-link status-red" onClick={() => {
                  setRemoving(true); setMessage(''); setFailure(''); onEditing(true);
                }}><FiTrash2 /> Remove</button>}
              </div>
            )}
          </div>
        </div>
      )}
      {removing && <p>Remove your profile photo and use your initials instead?</p>}
      {(failure || error) && <p className="status-red small" role="alert">{failure || error}</p>}
      {message && <p className="status-green small" role="status">{message}</p>}
      {(image || removing) && (
        <footer className="patient-actions">
          <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={reset}>Cancel</button>
          <button type="button" className={removing ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy} onClick={apply}>
            {busy ? 'Updating…' : removing ? 'Remove photo' : 'Save photo'}
          </button>
        </footer>
      )}
    </section>
  );
}
