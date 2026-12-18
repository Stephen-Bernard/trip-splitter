import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { shortDate } from '../format.js';

export default function Dashboard() {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tripName, setTripName] = useState('');
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    api('/trips')
      .then(setTrips)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const createTrip = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const trip = await api('/trips', { method: 'POST', body: { name: tripName } });
      navigate(`/trips/${trip._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const joinTrip = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const trip = await api('/trips/join', { method: 'POST', body: { joinCode } });
      navigate(`/trips/${trip._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <h2>My Trips</h2>
      {error && <div className="alert">{error}</div>}

      <div className="grid-2">
        <form className="card stack" onSubmit={createTrip}>
          <h3>Create a trip</h3>
          <input
            placeholder="e.g. Goa Trip"
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            required
          />
          <button className="btn">Create</button>
        </form>

        <form className="card stack" onSubmit={joinTrip}>
          <h3>Join with a code</h3>
          <input
            placeholder="6-character join code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={6}
            required
          />
          <button className="btn secondary">Join</button>
        </form>
      </div>

      {loading ? (
        <p className="muted">Loading trips...</p>
      ) : trips.length === 0 ? (
        <p className="muted">No trips yet. Create one or join with a code from a friend.</p>
      ) : (
        <div className="stack">
          {trips.map((t) => (
            <Link key={t._id} to={`/trips/${t._id}`} className="card trip-link">
              <div>
                <strong>{t.name}</strong>
                <div className="muted small-text">
                  {t.members.map((m) => m.name).join(', ')}
                </div>
              </div>
              <span className="muted small-text">{shortDate(t.createdAt)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
