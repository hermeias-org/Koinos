import React from 'react';
import Balance from '../components/Balance';
import './BalancePage.css';

function BalancePage() {
  return (
    <div className="balance-page">
      <div className="container">
        <h1>Balance Management</h1>
        <Balance />
      </div>
    </div>
  );
}

export default BalancePage;

