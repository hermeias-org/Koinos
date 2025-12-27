import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    if (user) {
      fetchBalance();
    }
  }, [user]);

  const fetchBalance = async () => {
    try {
      const response = await axios.get('/api/balance');
      setBalance(response.data);
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          Koinos
        </Link>
        <div className="navbar-menu">
          <Link to="/products" className="navbar-link">
            Browse
          </Link>
          {user ? (
            <>
              <Link to="/create-product" className="navbar-link">
                Sell
              </Link>
              <Link to="/messages" className="navbar-link">
                Messages
              </Link>
              <Link to="/transactions" className="navbar-link">
                Transactions
              </Link>
              {user.role === 'admin' && (
                <Link to="/admin" className="navbar-link" style={{ color: '#dc3545', fontWeight: 'bold' }}>
                  Admin
                </Link>
              )}
              <Link to="/balance" className="navbar-link balance-link">
                Balance: ${balance ? balance.balance.toFixed(2) : '0.00'}
              </Link>
              <Link to={`/profile/${user.id}`} className="navbar-link">
                {user.username}
              </Link>
              <button onClick={handleLogout} className="navbar-link btn-logout">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="navbar-link">
                Login
              </Link>
              <Link to="/register" className="navbar-link btn-register">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;

