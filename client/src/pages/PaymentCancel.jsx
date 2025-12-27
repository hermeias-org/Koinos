import React from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './PaymentCancel.css';

function PaymentCancel() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const transactionId = searchParams.get('transactionId');

  if (!user) {
    navigate('/login');
    return null;
  }

  return (
    <div className="payment-cancel">
      <div className="container">
        <div className="cancel-message">
          <div className="cancel-icon">✕</div>
          <h1>Payment Cancelled</h1>
          <p>Your payment was cancelled. No charges were made.</p>
          <p>The transaction has been created but is pending payment.</p>
          <div className="cancel-actions">
            <Link to="/transactions" className="btn btn-primary">
              View Transactions
            </Link>
            <Link to="/products" className="btn btn-secondary">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PaymentCancel;

