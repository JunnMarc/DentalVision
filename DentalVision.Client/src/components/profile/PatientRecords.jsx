import { useLayoutEffect, useRef, useState } from 'react';
import { FiCalendar, FiChevronRight, FiFileText, FiPlus } from 'react-icons/fi';
import { useTablePagination } from '../../hooks/useTablePagination';
import { formatCurrency } from '../../utils/currency';
import StatusBadge from '../common/StatusBadge';
import TablePagination from '../common/TablePagination';
import PatientDialog from './PatientDialog';

const date = value => new Date(value).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const time = value => new Date(value).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const segments = [
  { id: 'appointments', title: 'My Scheduled Appointments', short: 'Appointments', icon: FiCalendar },
  { id: 'invoices', title: 'My Billing Invoices', short: 'Invoices', icon: FiFileText }
];

const columns = {
  invoices: [
    { label: 'Invoice ID', render: row => 'INV-00' + row.id },
    { label: 'Date', render: row => date(row.invoiceDate) },
    { label: 'Total', numeric: true, render: row => formatCurrency(row.grandTotal) },
    { label: 'Balance due', numeric: true, render: row => formatCurrency(row.balanceDue) },
    { label: 'Status', render: row => <StatusBadge type="payment" status={row.paymentStatus} /> }
  ],
  appointments: [
    { label: 'Date', render: row => date(row.appointmentDate) },
    { label: 'Time', render: row => time(row.appointmentDate) },
    { label: 'Reason for visit', render: row => row.reason || 'Routine checkup' },
    { label: 'Clinician', render: row => row.dentistName || 'To be assigned' },
    { label: 'Status', render: row => <StatusBadge type="appointment" status={row.status} /> }
  ]
};

export default function PatientRecords({ appointments, invoices, active, onChange, errors, onRetry, onBook, loadingDentists }) {
  const [selected, setSelected] = useState(null);
  const [pageSize, setPageSize] = useState(1);
  const space = useRef(null);
  const billing = active === 'invoices';
  const appointmentPages = useTablePagination(appointments, pageSize, pageSize);
  const invoicePages = useTablePagination(invoices, pageSize, pageSize);
  const pages = billing ? invoicePages : appointmentPages;
  const current = segments.find(segment => segment.id === active);

  // Measure the space between the segmented control and the pagination footer.
  useLayoutEffect(() => {
    const slot = space.current;
    function fitRows() {
      const rowHeight = parseFloat(getComputedStyle(slot).getPropertyValue('--record-height'));
      const headerHeight = slot.querySelector('thead')?.offsetHeight || 0;
      setPageSize(Math.max(1, Math.floor((slot.clientHeight - headerHeight) / rowHeight)));
    }
    fitRows();
    const observer = new ResizeObserver(fitRows);
    observer.observe(slot);
    return () => observer.disconnect();
  }, [active, pages.count, errors]);

  function switchTab(event, index) {
    const keys = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 };
    const target = segments[keys[event.key]];
    if (target) {
      event.preventDefault();
      onChange(target.id);
      document.getElementById(target.id + '-tab').focus();
    }
  }

  return (
    <section className="patient-records" aria-label="My records">
      <header className="record-toolbar">
        <div className="record-tabs" role="tablist" aria-label="Choose records">
          {segments.map(({ id, icon: Icon, title, short }, index) => (
            <button key={id} id={id + '-tab'} type="button" role="tab" aria-selected={active === id}
              aria-controls="patient-records-panel" tabIndex={active === id ? 0 : -1}
              aria-label={title} onKeyDown={event => switchTab(event, index)} onClick={() => onChange(id)}>
              <Icon aria-hidden="true" size={17} />
              <span className="record-full">{title}</span><span className="record-short">{short}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={onBook} disabled={loadingDentists}
          aria-label="Book consultation" title="Book consultation" aria-haspopup="dialog">
          <FiPlus size={18} aria-hidden="true" />
          <span>Book<span className="booking-label"> consultation</span></span>
        </button>
      </header>
      <div id="patient-records-panel" role="tabpanel" aria-labelledby={active + '-tab'} ref={space}
        className={'record-space ' + active} tabIndex={0}>
        {errors[active] ? (
          <div className="record-empty" role="alert">
            <strong>Could not load your {active}.</strong>
            <button type="button" className="btn btn-outline-primary" onClick={onRetry}>Try again</button>
          </div>
        ) : pages.count === 0 ? (
          <div key={active} className="record-empty">
            <current.icon size={32} aria-hidden="true" />
            <strong>{billing ? 'No invoices yet' : 'No appointments yet'}</strong>
            <p>{billing ? 'Invoices will appear here when the clinic issues them.' : 'Book a consultation to request your first visit.'}</p>
          </div>
        ) : (
          <table key={active + '-' + pages.page} className="record-table" aria-label={current.title}>
            <thead><tr>
              {columns[active].map(({ label, numeric }) => (
                <th scope="col" key={label} className={numeric ? 'cell-number' : undefined}>{label}</th>
              ))}
              <th scope="col"><span className="visually-hidden">Details</span></th>
            </tr></thead>
            <tbody>
              {pages.items.map(record => {
                const title = billing ? 'Invoice INV-00' + record.id : 'Appointment on ' + date(record.appointmentDate) + ' at ' + time(record.appointmentDate);
                return (
                  <tr key={record.id}>
                    {columns[active].map(({ label, render, numeric }) => (
                      <td key={label} className={numeric ? 'cell-number' : undefined}>
                        {numeric && <span className="record-short" aria-hidden="true">{label} </span>}{render(record)}
                      </td>
                    ))}
                    <td>
                      <button type="button" className="portal-icon-button" aria-label={'View ' + title}
                        title="View details" onClick={() => setSelected(record)}><FiChevronRight size={18} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {pages.count > 0 && !errors[active] && <TablePagination pagination={pages} label={active} />}
      {selected && (
        <PatientDialog title={billing ? 'Invoice details' : 'Appointment details'} onClose={() => setSelected(null)}>
          <dl className="record-details">
            {columns[active].map(({ label, render, numeric }) => (
              <div key={label}><dt>{label}</dt><dd className={numeric ? 'cell-number' : undefined}>{render(selected)}</dd></div>
            ))}
          </dl>
        </PatientDialog>
      )}
    </section>
  );
}
