import { createContext, useContext, useId, useLayoutEffect, useRef } from 'react';
import { FiX } from 'react-icons/fi';

const Dismiss = createContext(null);

export function PatientCancel({ disabled = false }) {
  const dismiss = useContext(Dismiss);
  return <button type="button" className="btn btn-outline-secondary" disabled={disabled} onClick={dismiss}>Cancel</button>;
}

export default function PatientDialog({ title, onClose, children, busy = false }) {
  const ref = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function dismiss() {
    const dialog = ref.current;
    if (busy || dialog.inert) return;
    // Keep native focus containment until the dialog and backdrop finish fading out.
    dialog.inert = true;
    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    if (ref.current === dialog) {
      dialog.inert = false;
      onClose();
    }
  }

  return (
    <dialog ref={ref} className="patient-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="portal-icon-button" onClick={dismiss}
          disabled={busy} aria-label="Close" title="Close"><FiX size={20} /></button>
      </header>
      <Dismiss.Provider value={dismiss}>{children}</Dismiss.Provider>
    </dialog>
  );
}
