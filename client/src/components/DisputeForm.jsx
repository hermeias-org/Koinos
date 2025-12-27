import React, { useState } from 'react';
import axios from 'axios';
import './DisputeForm.css';

function DisputeForm({ transactionId, onDisputeCreated }) {
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please select a reason');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.post(`/api/transactions/${transactionId}/dispute`, {
        reason,
        description
      });
      setShowForm(false);
      setReason('');
      setDescription('');
      if (onDisputeCreated) {
        onDisputeCreated();
      }
      alert('Dispute opened successfully. An admin will review it.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to open dispute');
    } finally {
      setLoading(false);
    }
  };

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="btn btn-warning"
      >
        Open Dispute
      </button>
    );
  }

  return (
    <div className="dispute-form">
      <h3>Open Dispute</h3>
      {error && <div className="error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Reason *</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          >
            <option value="">Select a reason</option>
            <option value="Product not as described">Product not as described</option>
            <option value="Product not received">Product not received</option>
            <option value="Product damaged">Product damaged</option>
            <option value="Wrong product received">Wrong product received</option>
            <option value="Seller unresponsive">Seller unresponsive</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="form-group">
          <label>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Provide details about the issue..."
            rows="4"
          />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-warning" disabled={loading}>
            {loading ? 'Submitting...' : 'Submit Dispute'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowForm(false);
              setError('');
            }}
            className="btn btn-secondary"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default DisputeForm;

