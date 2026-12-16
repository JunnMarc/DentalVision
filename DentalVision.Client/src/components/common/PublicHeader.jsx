import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function PublicHeader() {
  const { user } = useAuth();
  const [search] = useSearchParams();
  const clinic = search.get('clinic');
  const bookingSearch = clinic ? '?clinic=' + encodeURIComponent(clinic) : '';
  const isPatient = user?.role === 4 || user?.role === 'Patient';

  return (
    <header className="public-header">
      <div className="public-container public-header-inner">
        <Link to={{ pathname: '/', search: bookingSearch }} className="public-brand">
          <img src={import.meta.env.BASE_URL + 'dentalvision-icon.png'} width={38} height={38} alt="" />
          DentalVision
        </Link>
        <nav className="public-nav" aria-label="DentalVision">
          <NavLink to={{ pathname: '/track-booking', search: bookingSearch }}>Track booking</NavLink>
          {user ? (
            <Link to={isPatient ? '/my-profile' : '/dashboard'}>My portal</Link>
          ) : <NavLink to="/login">Sign in</NavLink>}
          <NavLink to={{ pathname: '/book', search: bookingSearch }} className="btn btn-primary">Book Now</NavLink>
        </nav>
      </div>
    </header>
  );
}
