import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import EscrowStatus from '../components/EscrowStatus';
import DisputeForm from '../components/DisputeForm';
import Balance from '../components/Balance';
import './Transactions.css';

function Transactions() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    try {
      const response = await axios.get('/api/transactions');
      setTransactions(response.data);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTransactionStatus = async (id, status) => {
    try {
      await axios.put(`/api/transactions/${id}`, { status });
      fetchTransactions();
    } catch (error) {
      console.error('Error updating transaction:', error);
    }
  };

  if (loading) {
    return <div className="loading">Loading transactions...</div>;
  }

  return (
    <div className="transactions-page">
      <div className="transactions-header">
        <h1>My Transactions</h1>
        <Balance />
      </div>
      {transactions.length === 0 ? (
        <div className="no-transactions">
          <p>No transactions yet</p>
          <Link to="/products" className="btn btn-primary">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="transactions-list">
          {transactions.map((transaction) => {
            const isBuyer = transaction.buyerId === user.id;
            const isSeller = transaction.sellerId === user.id;

            return (
              <div key={transaction.id} className="transaction-card">
                <div className="transaction-header">
                  <div>
                    <h3>
                      {isBuyer ? 'Purchase' : 'Sale'}:{' '}
                      {transaction.product?.title || 'Product'}
                    </h3>
                    <p className="transaction-date">
                      {new Date(transaction.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className={`status-badge status-${transaction.status}`}>
                    {transaction.status}
                  </div>
                </div>

                {transaction.status === 'paid_escrow' && (
                  <EscrowStatus transaction={transaction} />
                )}

                {transaction.hasDispute && (
                  <div className="dispute-notice">
                    ⚠️ This transaction has an open dispute
                  </div>
                )}

                <div className="transaction-details">
                  <div className="transaction-info">
                    <p>
                      <strong>Amount:</strong> ${transaction.amount.toFixed(2)}
                      {transaction.platformFee && (
                        <span className="fee-info">
                          {' '}(Platform fee: ${transaction.platformFee.toFixed(2)})
                        </span>
                      )}
                    </p>
                    {transaction.sellerAmount && (
                      <p className="seller-amount">
                        <strong>Seller receives:</strong> ${transaction.sellerAmount.toFixed(2)}
                      </p>
                    )}
                    <p>
                      <strong>
                        {isBuyer ? 'Seller' : 'Buyer'}:
                      </strong>{' '}
                      {isBuyer
                        ? transaction.seller?.username
                        : transaction.buyer?.username}
                    </p>
                    {transaction.product && (
                      <Link
                        to={`/products/${transaction.product.id}`}
                        className="product-link"
                      >
                        View Product →
                      </Link>
                    )}
                  </div>

                  {transaction.status === 'paid_escrow' && !transaction.hasDispute && (
                    <div className="transaction-actions">
                      {(isBuyer || isSeller) && (
                        <DisputeForm
                          transactionId={transaction.id}
                          onDisputeCreated={fetchTransactions}
                        />
                      )}
                      {isBuyer && transaction.daysRemaining === 0 && (
                        <button
                          onClick={() =>
                            updateTransactionStatus(transaction.id, 'completed')
                          }
                          className="btn btn-success"
                        >
                          Mark as Completed
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Transactions;

