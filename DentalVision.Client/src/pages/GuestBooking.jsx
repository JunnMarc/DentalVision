import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCheck, FiPrinter } from 'react-icons/fi';
import PublicHeader from '../components/common/PublicHeader';
import StatusBadge from '../components/common/StatusBadge';
import { guestBooking, bookingError } from '../services/guestBooking';
import { formatCurrency } from '../utils/currency';

const steps = ['Service', 'Date & time', 'Your details', 'Review', 'Payment'];
const methods = { 0: 'Cash', 1: 'Credit or debit card', 2: 'Insurance', 3: 'Bank transfer', 4: 'E-wallet' };
const clinicDateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Manila'
});
const clinicTime = new Intl.DateTimeFormat('en-PH', { timeStyle: 'short', timeZone: 'Asia/Manila' });

function useClinic() {
  const [search] = useSearchParams();
  const clinic = search.get('clinic') || 'default';
  return clinic;
}

function clinicLink(path, clinic) {
  return clinic === 'default' ? path : path + '?clinic=' + encodeURIComponent(clinic);
}

function BookingPage({ children, title, subtitle }) {
  return (
    <div className="public-page booking-page">
      <PublicHeader />
      <main className="public-container booking-container">
        <div className="booking-heading">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}

function PriceBreakdown({ subtotal, discount = 0, tax = 0, total, balance }) {
  return (
    <dl className="booking-summary booking-prices">
      <dt>Subtotal</dt><dd>{formatCurrency(subtotal)}</dd>
      {discount > 0 && <><dt>Discount</dt><dd>{formatCurrency(-discount)}</dd></>}
      {tax > 0 && <><dt>Tax</dt><dd>{formatCurrency(tax)}</dd></>}
      <dt className="booking-total">Total</dt><dd className="booking-total">{formatCurrency(total)}</dd>
      {balance !== undefined && <><dt>Balance due</dt><dd>{formatCurrency(balance)}</dd></>}
    </dl>
  );
}

function BookingSummary({ booking, confirmed = false }) {
  return (
    <div className="booking-result">
      <div role={confirmed ? 'status' : undefined}>
        <h2>{confirmed ? 'Booking request received' : 'Booking details'}</h2>
        {confirmed && <p>Save your reference and use the email you entered to track your appointment and payments.</p>}
        <div className="booking-reference"><span>Booking reference</span><strong>{booking.reference}</strong></div>
      </div>
      <dl className="booking-summary">
        <dt>Service</dt><dd>{booking.service}</dd>
        <dt>Appointment time</dt><dd>{clinicDateTime.format(new Date(booking.startsAt))} Philippine time</dd>
        <dt>Appointment status</dt><dd><StatusBadge type="appointment" status={booking.appointmentStatus} /></dd>
        <dt>Payment status</dt><dd><StatusBadge type="payment" status={booking.paymentStatus} /></dd>
        {booking.grandTotal > 0 && <><dt>Selected payment method</dt><dd>{methods[booking.paymentMethod]} at the clinic</dd></>}
      </dl>
      <PriceBreakdown subtotal={booking.totalAmount} total={booking.grandTotal} discount={booking.discountAmount}
        tax={booking.taxAmount} balance={booking.balanceDue} />
      {booking.receipts.length > 0 ? (
        <section className="booking-receipts" aria-label="Payment receipts">
          <h3>Payment receipts</h3>
          <div className="table-responsive">
            <table className="table align-middle">
              <thead><tr><th scope="col">Receipt</th><th scope="col">Payment date</th><th scope="col">Method</th><th scope="col" className="cell-number">Amount</th></tr></thead>
              <tbody>
                {booking.receipts.map(receipt => (
                  <tr key={receipt.reference}>
                    <td>{receipt.reference}</td>
                    <td>{clinicDateTime.format(new Date(receipt.paidAt))}</td>
                    <td>{methods[receipt.method] || 'Other'}</td>
                    <td className="cell-number">{formatCurrency(receipt.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn btn-outline-primary no-print" type="button" onClick={() => window.print()}>
            <FiPrinter aria-hidden="true" /> Print receipt
          </button>
        </section>
      ) : booking.grandTotal > 0 ? (
        <p className="booking-note">Your receipt will appear here once the clinic records your payment.</p>
      ) : <p className="booking-note">No payment is due for this service.</p>}
    </div>
  );
}

function GuestBookingForm({ clinic }) {
  const [step, setStep] = useState(0);
  const [slotConflict, setSlotConflict] = useState(false);
  const [options, setOptions] = useState(null);
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState(null);
  const [startsAt, setStartsAt] = useState('');
  const [details, setDetails] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [method, setMethod] = useState('');
  const [optionError, setOptionError] = useState('');
  const [slotError, setSlotError] = useState('');
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [slotsAttempt, setSlotsAttempt] = useState(0);
  const requestId = useRef(null);
  const requestInFlight = useRef(false);
  const stepHeading = useRef(null);
  const service = options?.services.find(item => String(item.id) === serviceId);

  useEffect(() => {
    const controller = new AbortController();
    guestBooking.get('/guest-bookings/options', { headers: { 'X-Tenant-Slug': clinic }, signal: controller.signal })
      .then(response => setOptions(response.data))
      .catch(error => {
        if (!controller.signal.aborted) setOptionError(bookingError(error, 'Booking options could not be loaded.'));
      });
    return () => controller.abort();
  }, [clinic, optionsAttempt]);

  useEffect(() => {
    if (!date) return undefined;
    const controller = new AbortController();
    guestBooking.get('/guest-bookings/availability', {
      headers: { 'X-Tenant-Slug': clinic }, params: { date }, signal: controller.signal
    })
      .then(response => setSlots(response.data))
      .catch(error => {
        if (!controller.signal.aborted) setSlotError(bookingError(error, 'Available times could not be loaded.'));
      });
    return () => controller.abort();
  }, [clinic, date, slotsAttempt]);

  useEffect(() => {
    if (step > 0 || booking) stepHeading.current?.focus();
  }, [booking, step]);

  function changeDate(value) {
    setDate(value);
    setSlots(null);
    setSlotError('');
    setStartsAt('');
  }

  function retryOptions() {
    setOptions(null);
    setOptionError('');
    setOptionsAttempt(value => value + 1);
  }

  function retrySlots() {
    setSlots(null);
    setSlotError('');
    setSlotsAttempt(value => value + 1);
  }

  async function submit(event) {
    event.preventDefault();
    if (requestInFlight.current) return;
    setError('');
    setSlotConflict(false);

    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }

    requestInFlight.current = true;
    setBusy(true);
    try {
      requestId.current ??= crypto.randomUUID();
      const { data } = await guestBooking.post('/guest-bookings', {
        ...Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value.trim()])),
        requestId: requestId.current, serviceId: service.id, startsAt,
        quotedPrice: service.total, paymentMethod: service.total === 0 ? 0 : Number(method)
      }, { headers: { 'X-Tenant-Slug': clinic } });
      setBooking(data);
    } catch (error) {
      setError(bookingError(error, 'We could not confirm your booking. Please retry.'));
      setSlotConflict(error.response?.status === 409);
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  function goBack() {
    setError('');
    setSlotConflict(false);
    if (step === 1) retryOptions();
    if (step === 2 && date) {
      setStartsAt('');
      retrySlots();
    }
    setStep(step - 1);
  }

  if (booking) {
    return (
      <BookingPage title="Booking confirmation">
        <section className="booking-card" tabIndex={-1} ref={stepHeading}>
          <BookingSummary booking={booking} confirmed />
          <Link className="btn btn-outline-primary mt-3 no-print" to={clinicLink('/track-booking', clinic)} state={{ reference: booking.reference }}>Track this booking</Link>
        </section>
      </BookingPage>
    );
  }

  return (
    <BookingPage title="Book a dental visit" subtitle={options ? options.clinic : 'Book an appointment without creating an account.'}>
      <ol className="booking-progress" aria-label="Booking steps">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === step ? 'step' : undefined}>
            <span aria-hidden="true">{index < step ? <FiCheck /> : index + 1}</span>{label}
          </li>
        ))}
      </ol>

      <section className="booking-card" aria-labelledby="booking-step-title">
        <h2 id="booking-step-title" ref={stepHeading} tabIndex={-1}>{steps[step]}</h2>
        {error && <p className="alert alert-danger" role="alert">{error}</p>}
        {slotConflict && (
          <button type="button" className="btn btn-outline-primary mb-3" onClick={() => {
            setError('');
            setSlotConflict(false);
            setStartsAt('');
            retryOptions();
            retrySlots();
            setStep(0);
          }}>
            Refresh booking options
          </button>
        )}
        <form onSubmit={submit} aria-busy={busy}>
          {step === 0 && (
            <fieldset className="booking-options">
              <legend className="visually-hidden">Choose a service</legend>
              {optionError ? (
                <div role="alert"><p>{optionError}</p><button type="button" className="btn btn-outline-primary" onClick={retryOptions}>Try again</button></div>
              ) : !options ? <p role="status">Loading services…</p> : options.services.length === 0 ? (
                <p>No services are available to book online at this clinic.</p>
              ) : options.services.map(item => (
                <label key={item.id} className="booking-option">
                  <input type="radio" name="service" value={item.id} required checked={serviceId === String(item.id)}
                    onChange={(event) => setServiceId(event.target.value)} />
                  <span><strong>{item.serviceName}</strong>{item.description && <small>{item.description}</small>}</span>
                  <strong className="booking-option-price">{formatCurrency(item.total)}</strong>
                </label>
              ))}
            </fieldset>
          )}

          {step === 1 && (
            <div>
              <label className="form-label" htmlFor="visit-date">Appointment date</label>
              <input className="form-control booking-date" id="visit-date" type="date" min={options.today}
                max={options.lastDate} value={date} onChange={(event) => changeDate(event.target.value)} required />
              <p className="booking-note">Times are shown in Philippine time.</p>
              {slotError && <div role="alert"><p>{slotError}</p><button type="button" className="btn btn-outline-primary" onClick={retrySlots}>Try again</button></div>}
              {date && !slots && !slotError && <p role="status">Checking appointment times…</p>}
              {slots?.length === 0 && <p role="status">No times are available on this date. Choose another date.</p>}
              {slots?.length > 0 && (
                <fieldset className="booking-slots">
                  <legend className="visually-hidden">Available times</legend>
                  {slots.map(slot => (
                    <label key={slot}>
                      <input type="radio" name="visit-time" value={slot} required checked={startsAt === slot}
                        onChange={(event) => setStartsAt(event.target.value)} />
                      {clinicTime.format(new Date(slot))}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="booking-fields">
              {[
                ['firstName', 'First name', 'text', 'given-name', 80],
                ['lastName', 'Last name', 'text', 'family-name', 80],
                ['email', 'Email address', 'email', 'email', 254],
                ['phone', 'Phone number', 'tel', 'tel', 32]
              ].map(([name, label, type, autocomplete, max]) => (
                <label key={name}>{label}
                  <input className="form-control" type={type} name={name} autoComplete={autocomplete} maxLength={max}
                    pattern={type === 'text' || type === 'tel' ? '.*[^\\s].*' : undefined}
                    required value={details[name]} onChange={(event) => setDetails({ ...details, [name]: event.target.value })} />
                </label>
              ))}
              <p className="booking-note">Use this email with your booking reference to check your appointment and receipt.</p>
            </div>
          )}

          {step === 3 && (
            <>
              <dl className="booking-summary">
                <dt>Service</dt><dd>{service.serviceName}</dd>
                <dt>Appointment</dt><dd>{clinicDateTime.format(new Date(startsAt))} Philippine time</dd>
                <dt>Customer</dt><dd>{details.firstName} {details.lastName}</dd>
                <dt>Email</dt><dd>{details.email}</dd>
                <dt>Phone</dt><dd>{details.phone}</dd>
              </dl>
              <PriceBreakdown subtotal={service.price} tax={service.tax} total={service.total} />
            </>
          )}

          {step === 4 && (
            <>
              {service.total > 0 ? (
                <fieldset className="booking-options">
                  <legend>Pay at the clinic</legend>
                  <p>Choose how you plan to pay when you visit. No payment is collected when you book.</p>
                  {[0, 1].map(value => (
                    <label className="booking-option" key={value}>
                      <input type="radio" name="payment-method" value={value} required checked={method === String(value)}
                        onChange={(event) => setMethod(event.target.value)} />
                      <span>{methods[value]}</span>
                    </label>
                  ))}
                </fieldset>
              ) : <p>No payment is due for this service.</p>}
              <PriceBreakdown subtotal={service.price} tax={service.tax} total={service.total} />
            </>
          )}

          <div className="booking-actions">
            {step > 0 && <button type="button" className="btn btn-outline-secondary" onClick={goBack} disabled={busy}><FiArrowLeft aria-hidden="true" /> Back</button>}
            <button type="submit" className="btn btn-primary"
              disabled={busy || (step === 0 && !service) || (step === 1 && !startsAt)}>
              {busy ? 'Submitting…' : step === 4 ? 'Confirm booking' : 'Continue'}
              {!busy && <FiArrowRight aria-hidden="true" />}
            </button>
          </div>
        </form>
      </section>
      <Link className="booking-track-link" to={clinicLink('/track-booking', clinic)}>Already booked? Track your booking</Link>
    </BookingPage>
  );
}

export default function GuestBooking() {
  const clinic = useClinic();
  return <GuestBookingForm key={clinic} clinic={clinic} />;
}

export function TrackBooking() {
  const clinic = useClinic();
  const { state } = useLocation();
  const [reference, setReference] = useState(state?.reference || '');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function track(event) {
    event.preventDefault();
    setBooking(null);
    setError('');
    setBusy(true);
    try {
      const { data } = await guestBooking.post('/guest-bookings/track',
        { reference: reference.trim(), email: email.trim() }, { headers: { 'X-Tenant-Slug': clinic } });
      setBooking(data);
    } catch (error) {
      setError(bookingError(error, 'Could not check your booking. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <BookingPage title="Track your booking" subtitle="Enter the reference number and email address used to book.">
      <section className="booking-card">
        <form onSubmit={track} className="no-print" aria-busy={busy}>
          <div className="booking-fields">
            <label>Booking reference<input className="form-control" autoComplete="off" required maxLength={23}
              placeholder="DV-…" value={reference} onChange={(event) => setReference(event.target.value)} /></label>
            <label>Email address<input className="form-control" type="email" autoComplete="email" required maxLength={254}
              value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          </div>
          <button type="submit" className="btn btn-primary my-3" disabled={busy}>{busy ? 'Checking…' : 'Find booking'}</button>
          {error && <p className="alert alert-danger" role="alert">{error}</p>}
        </form>
        {booking && <BookingSummary booking={booking} />}
      </section>
    </BookingPage>
  );
}
