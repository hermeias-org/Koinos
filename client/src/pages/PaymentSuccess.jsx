import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './PaymentSuccess.css';

function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const transactionId = searchParams.get('transactionId');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // Transaction status will be updated by webhook
    // Just redirect after a moment
    const timer = setTimeout(() => {
      navigate('/transactions');
    }, 3000);

    return () => clearTimeout(timer);
  }, [user, navigate]);

  return (
    <div className="payment-success">
      <div className="container">
        <div className="success-message">
          <div className="success-icon">✓</div>
          <h1>Payment Successful!</h1>
          <p>Your payment has been received and is being held in escrow.</p>
          <p>Funds will be released to the seller after 14 days, or earlier if you mark the transaction as completed.</p>
          <p>Redirecting to transactions...</p>
        </div>
      </div>
    </div>
  );
}

export default PaymentSuccess;

