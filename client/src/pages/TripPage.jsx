import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { money, shortDate } from '../format.js';

export default function TripPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [trip, setTrip] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [settlement, setSettlement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // add-expense form
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [excluded, setExcluded] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, e, s] = await Promise.all([
        api(`/trips/${id}`),
        api(`/trips/${id}/expenses`),
        api(`/trips/${id}/settlement`),
      ]);
      setTrip(t);
      setExpenses(e);
      setSettlement(s);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="muted">Loading trip...</p>;
  if (!trip)
    return (
      <div>
        <div className="alert">{error || 'Trip not found'}</div>
        <Link to="/">← Back to trips</Link>
      </div>
    );

  const isOwner = trip.owner === user.id;
  const splitAmong = trip.members.filter((m) => !excluded.includes(m._id)).map((m) => m._id);

  const toggleMember = (memberId) => {
    setExcluded((prev) =>
      prev.includes(memberId) ? prev.filter((x) => x !== memberId) : [...prev, memberId]
    );
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(trip.joinCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (splitAmong.length === 0) {
      setError('Select at least one person to split between');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api(`/trips/${id}/expenses`, {
        method: 'POST',
        body: {
          description,
          amount: Number(amount),
          paidBy: paidBy || user.id,
          splitAmong,
        },
      });
      setDescription('');
      setAmount('');
      setExcluded([]);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async (expenseId) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await api(`/trips/${id}/expenses/${expenseId}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteTrip = async () => {
    if (!window.confirm('Delete this trip and all its expenses?')) return;
    try {
      await api(`/trips/${id}`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <Link to="/">← All trips</Link>
      {error && <div className="alert">{error}</div>}

      {/* Trip header */}
      <div className="card stack">
        <div className="row between">
          <h2 className="no-margin">{trip.name}</h2>
          {isOwner && (
            <button className="btn danger small" onClick={deleteTrip}>
              Delete trip
            </button>
          )}
        </div>
        <div className="muted">Share this code so friends can join:</div>
        <div className="row">
          <span className="code">{trip.joinCode}</span>
          <button className="btn small secondary" onClick={copyCode}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <div className="muted">Members: {trip.members.map((m) => m.name).join(', ')}</div>
      </div>

      {/* Settlement */}
      {settlement && (
        <div className="card stack">
          <h3 className="no-margin">Settlement</h3>
          <div>
            Total spent: <strong>{money(settlement.total)}</strong>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Paid</th>
                  <th>Share</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {settlement.members.map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td>{money(m.paid)}</td>
                    <td>{money(m.share)}</td>
                    <td className={m.balance > 0 ? 'pos' : m.balance < 0 ? 'neg' : ''}>
                      {m.balance > 0
                        ? `gets back ${money(m.balance)}`
                        : m.balance < 0
                        ? `owes ${money(-m.balance)}`
                        : 'settled'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <strong>Who pays whom</strong>
            {settlement.settlements.length === 0 ? (
              <p className="muted">Everyone is settled up 🎉</p>
            ) : (
              <ul className="pay-list">
                {settlement.settlements.map((s, i) => (
                  <li key={i}>
                    <strong>{s.fromName}</strong> pays <strong>{s.toName}</strong>{' '}
                    <span className="pill">{money(s.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Add expense */}
      <form className="card stack" onSubmit={addExpense}>
        <h3 className="no-margin">Add an expense</h3>
        <div className="grid-2">
          <label>
            What was it for?
            <input
              placeholder="Hotel, Food, Cab..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>
          <label>
            Amount (₹)
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>
        </div>

        <label>
          Paid by
          <select value={paidBy || user.id} onChange={(e) => setPaidBy(e.target.value)}>
            {trip.members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
                {m._id === user.id ? ' (you)' : ''}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="label-text">Split equally between</div>
          <div className="checks">
            {trip.members.map((m) => (
              <label key={m._id} className="check">
                <input
                  type="checkbox"
                  checked={!excluded.includes(m._id)}
                  onChange={() => toggleMember(m._id)}
                />
                {m.name}
              </label>
            ))}
          </div>
        </div>

        <button className="btn" disabled={saving}>
          {saving ? 'Saving...' : 'Add expense'}
        </button>
      </form>

      {/* Expense list */}
      <div className="card stack">
        <h3 className="no-margin">Expenses ({expenses.length})</h3>
        {expenses.length === 0 ? (
          <p className="muted">No expenses yet.</p>
        ) : (
          expenses.map((ex) => (
            <div key={ex._id} className="expense">
              <div>
                <strong>{ex.description}</strong>
                <div className="muted small-text">
                  Paid by {ex.paidBy?.name || 'Unknown'} · {shortDate(ex.date)} · split between{' '}
                  {ex.splitAmong.length}
                </div>
              </div>
              <div className="row">
                <strong>{money(ex.amount)}</strong>
                {(ex.createdBy === user.id || isOwner) && (
                  <button className="btn danger small" onClick={() => deleteExpense(ex._id)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
