import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Balance.css';

function Balance() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [topupAmount, setTopupAmount] = useState('');
  const [showTopupForm, setShowTopupForm] = useState(false);
  const [topupLoading, setTopupLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [verifyingTopup, setVerifyingTopup] = useState(false);
  const pollingIntervalRef = useRef(null);

  useEffect(() => {
    if (user) {
      fetchBalance();
    }
  }, [user]);

  useEffect(() => {
    const topupStatus = searchParams.get('topup');
    const topupId = searchParams.get('id');
    
    if (topupStatus === 'success' && topupId) {
      // Clear URL parameters
      window.history.replaceState({}, '', '/balance');
      
      // Start polling for balance update
      handlePaymentSuccess(topupId);
    } else if (topupStatus === 'cancel') {
      setError('Topup was cancelled. No payment was processed.');
      window.history.replaceState({}, '', '/balance');
    }
    
    // Cleanup polling on unmount
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [searchParams]);

  const fetchBalance = async () => {
    try {
      setError(null);
      const response = await axios.get('/api/balance');
      setBalance(response.data);
    } catch (error) {
      console.error('Error fetching balance:', error);
      setError('Failed to load balance. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = async (topupId) => {
    setSuccessMessage('Payment successful! Verifying your balance...');
    setVerifyingTopup(true);
    
    // Immediate balance fetch
    await fetchBalance();
    
    // Verify topup status
    try {
      const verifyResponse = await axios.post('/api/balance/verify-topup', { topupId });
      
      if (verifyResponse.data.verified) {
        if (verifyResponse.data.updated) {
          setSuccessMessage('Payment verified! Your balance has been updated.');
        } else {
          setSuccessMessage('Payment verified! Your balance is up to date.');
        }
        // Refresh balance to show updated amount
        await fetchBalance();
        
        // Clear success message after 5 seconds
        setTimeout(() => setSuccessMessage(null), 5000);
        setVerifyingTopup(false);
        return;
      }
      
      // If not verified yet, start polling
      if (verifyResponse.data.pending) {
        setSuccessMessage('Payment received! Processing your balance update...');
        startBalancePolling(topupId, verifyResponse.data.waitTime || 30);
      } else if (verifyResponse.data.needsVerification) {
        setError('Payment verification is taking longer than expected. Please contact support if your payment was successful.');
        setVerifyingTopup(false);
      }
    } catch (error) {
      console.error('Error verifying topup:', error);
      // Start polling anyway as fallback
      setSuccessMessage('Payment received! Verifying your balance...');
      startBalancePolling(topupId, 30);
    }
  };

  const startBalancePolling = (topupId, maxWaitSeconds = 30) => {
    let attempts = 0;
    const maxAttempts = Math.ceil(maxWaitSeconds / 2); // Poll every 2 seconds
    
    pollingIntervalRef.current = setInterval(async () => {
      attempts++;
      
      try {
        // Fetch balance first
        await fetchBalance();
        
        // Then verify topup
        const verifyResponse = await axios.post('/api/balance/verify-topup', { topupId });
        
        if (verifyResponse.data.verified) {
          // Success! Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          
          setSuccessMessage('Payment verified! Your balance has been updated.');
          setVerifyingTopup(false);
          
          // Refresh balance one more time
          await fetchBalance();
          
          // Clear success message after 5 seconds
          setTimeout(() => setSuccessMessage(null), 5000);
        } else if (verifyResponse.data.pending && attempts < maxAttempts) {
          // Still pending, continue polling
          setSuccessMessage(`Payment received! Processing... (${attempts}/${maxAttempts})`);
        } else {
          // Max attempts reached or needs verification
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          
          if (verifyResponse.data.needsVerification) {
            setError('Payment verification is taking longer than expected. Please contact support if your payment was successful.');
          } else {
            setError('Unable to verify payment automatically. Please refresh the page or contact support.');
          }
          setVerifyingTopup(false);
        }
      } catch (error) {
        console.error('Error during balance polling:', error);
        
        if (attempts >= maxAttempts) {
          // Stop polling after max attempts
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          setError('Unable to verify payment. Please refresh the page to check your balance.');
          setVerifyingTopup(false);
        }
      }
    }, 2000); // Poll every 2 seconds
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    
    const amount = parseFloat(withdrawAmount);

    if (!amount || amount <= 0 || isNaN(amount)) {
      setError('Please enter a valid amount');
      return;
    }

    if (amount > balance.balance) {
      setError('Insufficient balance');
      return;
    }

    try {
      await axios.post('/api/balance/withdraw', { amount });
      setSuccessMessage('Withdrawal request submitted. Pending admin approval.');
      setWithdrawAmount('');
      setShowWithdrawForm(false);
      fetchBalance();
      
      // Clear success message after 5 seconds
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (error) {
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.details ||
                          'Failed to submit withdrawal request';
      setError(errorMessage);
      console.error('Withdrawal error:', error);
    }
  };

  const handleTopup = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    
    const amount = parseFloat(topupAmount);

    if (!amount || amount <= 0 || isNaN(amount)) {
      setError('Please enter a valid amount');
      return;
    }

    if (amount < 1) {
      setError('Minimum topup amount is $1.00');
      return;
    }

    try {
      setTopupLoading(true);
      const response = await axios.post('/api/balance/topup', { amount });
      
      if (response.data.checkoutUrl) {
        // Redirect to payment checkout
        window.location.href = response.data.checkoutUrl;
      } else {
        throw new Error('No checkout URL received');
      }
    } catch (error) {
      setTopupLoading(false);
      const errorMessage = error.response?.data?.details || 
                          error.response?.data?.error || 
                          error.message || 
                          'Failed to initiate topup. Please try again or contact support.';
      setError(errorMessage);
      console.error('Topup error:', error);
    }
  };

  if (loading) {
    return <div className="loading">Loading balance...</div>;
  }

  if (!balance) {
    return null;
  }

  return (
    <div className="balance-widget">
      <h3>My Balance</h3>
      
      {/* Error Message */}
      {error && (
        <div className="alert alert-error" style={{ 
          padding: '10px', 
          marginBottom: '15px', 
          backgroundColor: '#fee', 
          color: '#c33', 
          borderRadius: '4px',
          border: '1px solid #fcc'
        }}>
          {error}
          <button 
            onClick={() => setError(null)}
            style={{ 
              float: 'right', 
              background: 'none', 
              border: 'none', 
              color: '#c33', 
              cursor: 'pointer',
              fontSize: '18px',
              fontWeight: 'bold'
            }}
          >
            ×
          </button>
        </div>
      )}
      
      {/* Success Message */}
      {successMessage && (
        <div className="alert alert-success" style={{ 
          padding: '10px', 
          marginBottom: '15px', 
          backgroundColor: '#efe', 
          color: '#3c3', 
          borderRadius: '4px',
          border: '1px solid #cfc'
        }}>
          {successMessage}
          {verifyingTopup && <span style={{ marginLeft: '10px' }}>⏳</span>}
          <button 
            onClick={() => {
              setSuccessMessage(null);
              setVerifyingTopup(false);
            }}
            style={{ 
              float: 'right', 
              background: 'none', 
              border: 'none', 
              color: '#3c3', 
              cursor: 'pointer',
              fontSize: '18px',
              fontWeight: 'bold'
            }}
          >
            ×
          </button>
        </div>
      )}
      
      <div className="balance-amount">
        <span className="balance-value">${balance.balance.toFixed(2)}</span>
      </div>
      <div className="balance-details">
        <div className="balance-item">
          <span>Pending Withdrawal:</span>
          <span>${balance.pendingWithdrawal.toFixed(2)}</span>
        </div>
        <div className="balance-item">
          <span>Total Earned:</span>
          <span>${balance.totalEarned.toFixed(2)}</span>
        </div>
      </div>
      <div className="balance-actions">
        {!showTopupForm ? (
          <button
            onClick={() => setShowTopupForm(true)}
            className="btn btn-success"
            style={{ marginBottom: '10px' }}
          >
            Top Up Balance
          </button>
        ) : (
          <form onSubmit={handleTopup} className="topup-form">
            <input
              type="number"
              step="0.01"
              min="1"
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value)}
              placeholder="Amount (min $1.00)"
              required
            />
            <div className="topup-actions">
              <button type="submit" className="btn btn-success btn-sm" disabled={topupLoading}>
                {topupLoading ? 'Processing...' : 'Proceed to Payment'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTopupForm(false);
                  setTopupAmount('');
                }}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {balance.balance > 0 && (
          <>
            {!showWithdrawForm ? (
              <button
                onClick={() => setShowWithdrawForm(true)}
                className="btn btn-primary"
              >
                Request Withdrawal
              </button>
            ) : (
              <form onSubmit={handleWithdraw} className="withdraw-form">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={balance.balance}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="Amount"
                  required
                />
                <div className="withdraw-actions">
                  <button type="submit" className="btn btn-primary btn-sm">
                    Submit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowWithdrawForm(false);
                      setWithdrawAmount('');
                    }}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default Balance;

