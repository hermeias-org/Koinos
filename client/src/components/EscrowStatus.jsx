import React from 'react';
import './EscrowStatus.css';

function EscrowStatus({ transaction }) {
  if (!transaction.escrow || transaction.status !== 'paid_escrow') {
    return null;
  }

  const daysRemaining = transaction.daysRemaining;
  const releaseDate = transaction.escrowReleaseDate
    ? new Date(transaction.escrowReleaseDate)
    : null;

  return (
    <div className="escrow-status">
      <div className="escrow-header">
        <span className="escrow-icon">🔒</span>
        <strong>Funds in Escrow</strong>
      </div>
      <div className="escrow-details">
        {daysRemaining !== null && daysRemaining > 0 ? (
          <p>
            Funds will be released in <strong>{daysRemaining} day{daysRemaining !== 1 ? 's' : ''}</strong>
            {releaseDate && (
              <span className="release-date">
                {' '}({releaseDate.toLocaleDateString()})
              </span>
            )}
          </p>
        ) : (
          <p>
            <strong>Escrow period completed</strong>
            {releaseDate && (
              <span className="release-date">
                {' '}(Released on {releaseDate.toLocaleDateString()})
              </span>
            )}
          </p>
        )}
        <p className="escrow-note">
          Funds are held securely for 14 days to protect both buyer and seller.
        </p>
      </div>
    </div>
  );
}

export default EscrowStatus;

