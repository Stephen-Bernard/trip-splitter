import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          ✈️ Eight Wonders-Trip Splitter பயணச் செலவுக் கணக்கீடு
        </Link>
        {user && (
          <div className="row">
            <span className="muted hide-mobile">Hi, {user.name}</span>
            <button className="btn small secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
