import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff, FiLock, FiMail } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import dentalVisionLogo from '../assets/dentalvision-logo.png';
import DemoLoginCards from '../components/auth/DemoLoginCards';
import Modal from '../components/common/Modal';
import PublicHeader from '../components/common/PublicHeader';
import './Login.css';

const rememberedEmailKey = 'dentalvision.rememberedEmail';

export const Login = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [isRegisterClinic, setIsRegisterClinic] = useState(false);
  const [email, setEmail] = useState(() => localStorage.getItem(rememberedEmailKey) || '');
  const [rememberEmail, setRememberEmail] = useState(Boolean(email));
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordHelp, setShowPasswordHelp] = useState(false);
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [clinicSlug, setClinicSlug] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);

    const result = await login(email, password);
    setLoading(false);

    if (result.success) {
      if (rememberEmail) localStorage.setItem(rememberedEmailKey, email);
      const savedUser = JSON.parse(localStorage.getItem('user'));
      if (savedUser && (savedUser.role === 4 || savedUser.role === 'Patient')) {
        navigate('/my-profile');
      } else {
        navigate('/dashboard');
      }
    } else {
      setError(result.message);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!acceptedTerms) {
      setError('You must accept the Terms of Service and Privacy Policy to register.');
      return;
    }
    setError('');
    setSuccessMessage('');
    setLoading(true);

    try {
      await api.post('/auth/register', {
        email,
        password,
        firstName,
        lastName,
        role: 4 // Patient
      });

      const loginRes = await login(email, password);
      setLoading(false);

      if (loginRes.success) {
        navigate('/my-profile');
      } else {
        setError("Registration succeeded, but login failed. Please sign in manually.");
        setIsRegister(false);
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Registration failed. Email might already be taken.");
      setLoading(false);
    }
  };

  const handleRegisterClinicSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);

    if (!acceptedTerms) {
      setError('You must accept the Terms of Service and Privacy Policy to register.');
      setLoading(false);
      return;
    }

    try {
      await api.post('/auth/register-clinic', {
        clinicName,
        clinicSlug: clinicSlug.trim().toLowerCase(),
        adminEmail: email,
        adminPassword: password,
        adminFirstName: firstName,
        adminLastName: lastName
      });

      localStorage.setItem('tenant_slug', clinicSlug.trim().toLowerCase());
      setSuccessMessage('Clinic registered successfully! You can now log in using your admin credentials.');
      setLoading(false);
      setIsRegisterClinic(false);
      setIsRegister(false);
      setFirstName('');
      setLastName('');
      setClinicName('');
      setClinicSlug('');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Clinic registration failed. Slug might already be taken.');
      setLoading(false);
    }
  };

  const openRegistration = (clinic) => {
    setIsRegister(!clinic);
    setIsRegisterClinic(clinic);
    setAcceptedTerms(false);
    setShowPassword(false);
    setShowPasswordHelp(false);
    setError('');
    setSuccessMessage('');
  };

  const returnToSignIn = () => {
    setIsRegister(false);
    setIsRegisterClinic(false);
    setError('');
  };

  return (
    <div className="login-screen">
      <PublicHeader />
      <main className="login-page">
        <div className="login-shell">
          <section className="login-card" aria-labelledby="login-title">
            <header className="login-header">
              <img src={dentalVisionLogo} alt="DentalVision" width={108} height={71} />
              <h1 id="login-title">
                {isRegisterClinic ? 'Register a clinic' : isRegister ? 'Create a patient account' : 'Welcome back'}
              </h1>
              <p>
                {isRegisterClinic ? 'Set up your clinic workspace.' : isRegister ? 'Create an account to access your dental records and appointments.' : 'Sign in to access your dental clinic account.'}
              </p>
            </header>

            {error && <div className="alert alert-danger py-2 small mb-3" role="alert">{error}</div>}
            {successMessage && <div className="alert alert-success py-2 small mb-3" role="status">{successMessage}</div>}

            {!isRegister && !isRegisterClinic && (
              <form onSubmit={handleLoginSubmit}>
                <div className="login-field">
                  <label htmlFor="login-email" className="form-label">Email address</label>
                  <div className="login-input">
                    <FiMail size={19} aria-hidden="true" />
                    <input
                      id="login-email"
                      type="email"
                      name="email"
                      autoComplete="username"
                      className="form-control"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="login-field">
                  <label htmlFor="login-password" className="form-label">Password</label>
                  <div className="login-input login-password">
                    <FiLock size={19} aria-hidden="true" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      className="form-control"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="login-password-toggle"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <FiEyeOff size={19} aria-hidden="true" /> : <FiEye size={19} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
                <div className="login-options">
                  <label className="login-remember">
                    <input
                      type="checkbox"
                      checked={rememberEmail}
                      disabled={loading}
                      onChange={(e) => {
                        setRememberEmail(e.target.checked);
                        if (!e.target.checked) localStorage.removeItem(rememberedEmailKey);
                      }}
                    />
                    Remember my email
                  </label>
                  <button
                    type="button"
                    className="login-text-button"
                    aria-expanded={showPasswordHelp}
                    aria-controls="login-password-help"
                    onClick={() => setShowPasswordHelp(!showPasswordHelp)}
                  >
                    Forgot password?
                  </button>
                </div>
                <p className="login-password-help" id="login-password-help" hidden={!showPasswordHelp}>
                  Contact your dental clinic for help recovering access to your account.
                </p>
                <button type="submit" disabled={loading} className="login-submit">
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
                <div className="login-register">
                  New patient?{' '}
                  <button type="button" className="login-text-button" disabled={loading} onClick={() => openRegistration(false)}>
                    Create an account
                  </button>
                </div>
              </form>
            )}

            {/* Patient Register Form */}
            {isRegister && (
              <form onSubmit={handleRegisterSubmit}>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label" htmlFor="patient-first-name">First Name</label>
                    <input id="patient-first-name" autoComplete="given-name" type="text" className="form-control" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                  </div>
                  <div className="col-6">
                    <label className="form-label" htmlFor="patient-last-name">Last Name</label>
                    <input id="patient-last-name" autoComplete="family-name" type="text" className="form-control" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label" htmlFor="patient-email">Email Address</label>
                  <input id="patient-email" autoComplete="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="patient-password">Password</label>
                  <input id="patient-password" autoComplete="new-password" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <div className="form-check mb-3">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id="termsCheck"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                  />
                  <label className="form-check-label xsmall text-muted" htmlFor="termsCheck">
                    I agree to the <button type="button" className="login-text-button" onClick={() => setShowTermsModal(true)}>Terms of Service</button> and <button type="button" className="login-text-button" onClick={() => setShowPrivacyModal(true)}>Privacy Policy</button>.
                  </label>
                </div>
                <button type="submit" disabled={loading} className="login-submit">
                  {loading ? 'Creating Account...' : 'Create patient account'}
                </button>
                <div className="text-center mt-3">
                  <button type="button" className="login-text-button small" onClick={returnToSignIn}>
                    Back to sign in
                  </button>
                </div>
              </form>
            )}

            {/* Clinic Register Form */}
            {isRegisterClinic && (
              <form onSubmit={handleRegisterClinicSubmit}>
                <div className="mb-2">
                  <label className="form-label" htmlFor="clinic-name">Clinic Practice Name</label>
                  <input id="clinic-name" autoComplete="organization" type="text" className="form-control" placeholder="e.g. Metro Dental Specialists" value={clinicName} onChange={(e) => setClinicName(e.target.value)} required />
                </div>
                <div className="mb-2">
                  <label className="form-label" htmlFor="clinic-slug">Subdomain Slug</label>
                  <input id="clinic-slug" autoComplete="off" type="text" className="form-control" placeholder="e.g. metrodental" value={clinicSlug} onChange={(e) => setClinicSlug(e.target.value)} required />
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label" htmlFor="clinic-first-name">Admin First Name</label>
                    <input id="clinic-first-name" autoComplete="given-name" type="text" className="form-control" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                  </div>
                  <div className="col-6">
                    <label className="form-label" htmlFor="clinic-last-name">Admin Last Name</label>
                    <input id="clinic-last-name" autoComplete="family-name" type="text" className="form-control" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label" htmlFor="clinic-email">Admin Email</label>
                  <input id="clinic-email" autoComplete="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="clinic-password">Admin Password</label>
                  <input id="clinic-password" autoComplete="new-password" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <div className="form-check mb-3">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id="clinicTermsCheck"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                  />
                  <label className="form-check-label xsmall text-muted" htmlFor="clinicTermsCheck">
                    I agree to the <button type="button" className="login-text-button" onClick={() => setShowTermsModal(true)}>Terms of Service</button>.
                  </label>
                </div>
                <button type="submit" disabled={loading} className="login-submit">
                  {loading ? 'Setting up Workspace...' : 'Register clinic'}
                </button>
                <div className="text-center mt-3">
                  <button type="button" className="login-text-button small" onClick={returnToSignIn}>
                    Back to sign in
                  </button>
                </div>
              </form>
            )}
          </section>

          <div className="login-extra">
            {!isRegister && !isRegisterClinic && (
              <button type="button" className="login-text-button" disabled={loading} onClick={() => openRegistration(true)}>
                Register a clinic
              </button>
            )}
            <details className="login-demo">
              <summary>Demo accounts</summary>
              <DemoLoginCards
                onSelectCredentials={(selectedEmail, selectedPassword) => {
                  if (loading) return;
                  returnToSignIn();
                  setRememberEmail(false);
                  setShowPassword(false);
                  setShowPasswordHelp(false);
                  setEmail(selectedEmail);
                  setPassword(selectedPassword);
                  requestAnimationFrame(() => document.getElementById('login-email')?.focus());
                }}
              />
            </details>
          </div>
        </div>

        {/* Terms Modal */}
        <Modal
          isOpen={showTermsModal}
          onClose={() => setShowTermsModal(false)}
          title="Terms of Service"
          subtitle="DentalVision Cloud Clinical Platform"
          size="md"
        >
          <div className="small text-muted text-start" style={{ lineHeight: '1.6' }}>
            <p>By registering on DentalVision, you agree to:</p>
            <ul>
              <li>Accurate patient identity and contact disclosures.</li>
              <li>Consent to digital clinical charting and secure dental imaging storage.</li>
              <li>Confidentiality of clinical practitioner advice and notes.</li>
            </ul>
          </div>
        </Modal>

        {/* Privacy Policy Modal */}
        <Modal
          isOpen={showPrivacyModal}
          onClose={() => setShowPrivacyModal(false)}
          title="Privacy Policy & HIPAA Notice"
          subtitle="Data Privacy Standards"
          size="md"
        >
          <div className="small text-muted text-start" style={{ lineHeight: '1.6' }}>
            <p>Dental records are protected under healthcare privacy standards. Information is encrypted at rest and in transit.</p>
          </div>
        </Modal>
      </main>
    </div>
  );
};

export default Login;
