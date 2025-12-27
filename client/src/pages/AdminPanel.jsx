import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import ChatMonitor from '../components/ChatMonitor';
import './AdminPanel.css';

function AdminPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('stats');
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banModal, setBanModal] = useState({ show: false, user: null });
  const [banDays, setBanDays] = useState('');
  const [banReason, setBanReason] = useState('');
  const [actionMenu, setActionMenu] = useState({ show: false, userId: null });
  const [roleModal, setRoleModal] = useState({ show: false, user: null, newRole: '' });
  const [settingsModal, setSettingsModal] = useState({ show: false, user: null });

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    
    if (user.role !== 'admin') {
      setError('Access denied. Admin privileges required.');
      return;
    }
    
    fetchData();
  }, [user, navigate, activeTab]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      if (activeTab === 'stats') {
        const response = await axios.get('/api/admin/stats');
        setStats(response.data);
      } else if (activeTab === 'users') {
        const response = await axios.get('/api/admin/users');
        setUsers(response.data);
      } else if (activeTab === 'products') {
        const response = await axios.get('/api/admin/products');
        setProducts(response.data);
      } else if (activeTab === 'chats') {
        // ChatMonitor handles its own data fetching
      } else if (activeTab === 'disputes') {
        const response = await axios.get('/api/admin/disputes');
        setDisputes(response.data);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm('Are you sure you want to delete this product?')) {
      return;
    }
    
    try {
      await axios.delete(`/api/admin/products/${productId}`);
      setProducts(products.filter(p => p.id !== productId));
      alert('Product deleted successfully');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete product');
    }
  };

  const handleDisableProduct = async (productId, currentStatus) => {
    const newStatus = currentStatus === 'disabled' ? 'available' : 'disabled';
    try {
      await axios.put(`/api/admin/products/${productId}/status`, { status: newStatus });
      setProducts(products.map(p => 
        p.id === productId ? { ...p, status: newStatus } : p
      ));
      alert(`Product ${newStatus === 'disabled' ? 'disabled' : 'enabled'} successfully`);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update product');
    }
  };

  const handleBanUser = async () => {
    if (!banModal.user) return;
    
    try {
      const days = banDays ? parseInt(banDays) : null;
      await axios.post(`/api/admin/users/${banModal.user.id}/ban`, {
        days,
        reason: banReason || 'No reason provided'
      });
      
      setBanModal({ show: false, user: null });
      setBanDays('');
      setBanReason('');
      fetchData();
      alert(days ? `User banned for ${days} days` : 'User permanently banned');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to ban user');
    }
  };

  const handleUnbanUser = async (userId) => {
    if (!window.confirm('Are you sure you want to unban this user?')) {
      return;
    }
    
    try {
      await axios.post(`/api/admin/users/${userId}/unban`);
      fetchData();
      alert('User unbanned successfully');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to unban user');
    }
  };

  const handleResolveDispute = async (disputeId, resolution) => {
    if (!window.confirm(`Are you sure you want to ${resolution} this dispute?`)) {
      return;
    }

    try {
      await axios.put(`/api/admin/disputes/${disputeId}/resolve`, {
        resolution,
        adminNotes: `Resolved by admin: ${resolution}`
      });
      fetchData();
      alert(`Dispute ${resolution}d successfully`);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to resolve dispute');
    }
  };

  const handleActionClick = (userId, e) => {
    e.stopPropagation();
    setActionMenu({ show: !actionMenu.show || actionMenu.userId !== userId, userId });
  };

  const handleBanFromAction = (user) => {
    setActionMenu({ show: false, userId: null });
    setBanModal({ show: true, user });
  };

  const handleMessageUser = (userId) => {
    setActionMenu({ show: false, userId: null });
    navigate(`/messages?userId=${userId}`);
  };

  const handleViewProfile = (userId) => {
    setActionMenu({ show: false, userId: null });
    navigate(`/profile/${userId}`);
  };

  const handleManageRoles = (user) => {
    setActionMenu({ show: false, userId: null });
    setRoleModal({ show: true, user, newRole: user.role });
  };

  const handleChangeSettings = (user) => {
    setActionMenu({ show: false, userId: null });
    setSettingsModal({ show: true, user });
  };

  const handleUpdateRole = async () => {
    if (!roleModal.user || !roleModal.newRole) return;
    
    try {
      await axios.put(`/api/admin/users/${roleModal.user.id}/role`, {
        role: roleModal.newRole
      });
      setRoleModal({ show: false, user: null, newRole: '' });
      fetchData();
      alert('User role updated successfully');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update role');
    }
  };

  const handleUpdateSettings = async (settings) => {
    if (!settingsModal.user) return;
    
    try {
      await axios.put(`/api/admin/users/${settingsModal.user.id}/settings`, settings);
      setSettingsModal({ show: false, user: null });
      fetchData();
      alert('User settings updated successfully');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update settings');
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (actionMenu.show && !event.target.closest('.action-menu-container')) {
        setActionMenu({ show: false, userId: null });
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [actionMenu.show]);

  if (user?.role !== 'admin') {
    return (
      <div className="container">
        <div className="error">Access denied. Admin privileges required.</div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h1>Admin Panel</h1>
        <div className="admin-actions">
          <button onClick={() => navigate('/')} className="btn btn-secondary">
            Back to Site
          </button>
          <button onClick={logout} className="btn btn-danger">
            Logout
          </button>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          className={activeTab === 'stats' ? 'active' : ''}
          onClick={() => setActiveTab('stats')}
        >
          📊 Statistics
        </button>
        <button
          className={activeTab === 'users' ? 'active' : ''}
          onClick={() => setActiveTab('users')}
        >
          👥 Users ({users.length})
        </button>
        <button
          className={activeTab === 'products' ? 'active' : ''}
          onClick={() => setActiveTab('products')}
        >
          📦 Products ({products.length})
        </button>
        <button
          className={activeTab === 'chats' ? 'active' : ''}
          onClick={() => setActiveTab('chats')}
        >
          💬 Chat Monitor
        </button>
        <button
          className={activeTab === 'disputes' ? 'active' : ''}
          onClick={() => setActiveTab('disputes')}
        >
          ⚖️ Disputes ({disputes.length})
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="admin-content">
          {activeTab === 'stats' && stats && (
            <div className="stats-grid">
              <div className="stat-card">
                <h3>Total Users</h3>
                <p className="stat-number">{stats.totalUsers}</p>
                <p className="stat-detail">Admins: {stats.totalAdmins}</p>
              </div>
              <div className="stat-card">
                <h3>Banned Users</h3>
                <p className="stat-number">{stats.bannedUsers}</p>
              </div>
              <div className="stat-card">
                <h3>Total Products</h3>
                <p className="stat-number">{stats.totalProducts}</p>
                <p className="stat-detail">
                  Available: {stats.availableProducts} | 
                  Disabled: {stats.disabledProducts} | 
                  Sold: {stats.soldProducts}
                </p>
              </div>
              <div className="stat-card">
                <h3>Transactions</h3>
                <p className="stat-number">{stats.totalTransactions}</p>
                <p className="stat-detail">
                  Pending Payment: {stats.pendingPaymentTransactions || 0} | 
                  In Escrow: {stats.paidEscrowTransactions || 0} | 
                  Released: {stats.releasedTransactions || 0}
                </p>
              </div>
              <div className="stat-card">
                <h3>Platform Fees</h3>
                <p className="stat-number">${(stats.totalFeesCollected || 0).toFixed(2)}</p>
                <p className="stat-detail">
                  From {stats.totalFeeTransactions || 0} transactions
                </p>
              </div>
              <div className="stat-card">
                <h3>Disputes</h3>
                <p className="stat-number">{stats.openDisputes || 0}</p>
                <p className="stat-detail">Open disputes requiring review</p>
              </div>
              <div className="stat-card">
                <h3>Escrow Amount</h3>
                <p className="stat-number">${(stats.totalEscrowAmount || 0).toFixed(2)}</p>
                <p className="stat-detail">Currently held in escrow</p>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Products</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className={user.banned ? 'banned' : ''}>
                      <td>{user.username}</td>
                      <td>{user.email}</td>
                      <td>
                        <span className={`role-badge ${user.role}`}>
                          {user.role}
                        </span>
                      </td>
                      <td>
                        {user.banned ? (
                          <span className="ban-status">
                            {user.banExpires ? (
                              <>Banned until {new Date(user.banExpires).toLocaleDateString()}</>
                            ) : (
                              <>Permanently Banned</>
                            )}
                            {user.banReason && (
                              <div className="ban-reason">Reason: {user.banReason}</div>
                            )}
                          </span>
                        ) : (
                          <span className="status-ok">Active</span>
                        )}
                      </td>
                      <td>{user.productsCount}</td>
                      <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className="action-menu-container" style={{ position: 'relative' }}>
                          <button
                            onClick={(e) => handleActionClick(user.id, e)}
                            className="btn btn-primary btn-sm"
                          >
                            Action
                          </button>
                          {actionMenu.show && actionMenu.userId === user.id && (
                            <div className="action-dropdown">
                              <button
                                onClick={() => user.banned ? handleUnbanUser(user.id) : handleBanFromAction(user)}
                                className="action-item"
                                disabled={user.role === 'admin' && !user.banned}
                              >
                                {user.banned ? 'Unban' : 'Ban'}
                              </button>
                              <button
                                onClick={() => handleMessageUser(user.id)}
                                className="action-item"
                              >
                                Message
                              </button>
                              <button
                                onClick={() => handleViewProfile(user.id)}
                                className="action-item"
                              >
                                View Profile
                              </button>
                              <button
                                onClick={() => handleManageRoles(user)}
                                className="action-item"
                                disabled={user.role === 'admin'}
                              >
                                Manage Roles
                              </button>
                              <button
                                onClick={() => handleChangeSettings(user)}
                                className="action-item"
                              >
                                Change Settings
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'products' && (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Seller</th>
                    <th>Price</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>{product.title}</td>
                      <td>{product.seller?.username || 'Unknown'}</td>
                      <td>${product.price.toFixed(2)}</td>
                      <td>{product.category}</td>
                      <td>
                        <span className={`status-badge status-${product.status}`}>
                          {product.status}
                        </span>
                      </td>
                      <td>{new Date(product.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className="action-buttons">
                          <button
                            onClick={() => handleDisableProduct(product.id, product.status)}
                            className={`btn btn-sm ${
                              product.status === 'disabled' ? 'btn-success' : 'btn-secondary'
                            }`}
                          >
                            {product.status === 'disabled' ? 'Enable' : 'Disable'}
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="btn btn-danger btn-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'chats' && <ChatMonitor />}

          {activeTab === 'disputes' && (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>Opened By</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {disputes.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center' }}>
                        No disputes found
                      </td>
                    </tr>
                  ) : (
                    disputes.map((dispute) => (
                      <tr key={dispute.id}>
                        <td>
                          {dispute.transaction?.amount
                            ? `$${dispute.transaction.amount.toFixed(2)}`
                            : 'N/A'}
                        </td>
                        <td>{dispute.openedByUser?.username || 'Unknown'}</td>
                        <td>
                          <strong>{dispute.reason}</strong>
                          {dispute.description && (
                            <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                              {dispute.description}
                            </div>
                          )}
                        </td>
                        <td>
                          <span
                            className={`status-badge status-${dispute.status}`}
                          >
                            {dispute.status}
                          </span>
                        </td>
                        <td>{new Date(dispute.createdAt).toLocaleDateString()}</td>
                        <td>
                          {dispute.status === 'open' && (
                            <div className="action-buttons">
                              <button
                                onClick={() => handleResolveDispute(dispute.id, 'approve')}
                                className="btn btn-success btn-sm"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleResolveDispute(dispute.id, 'refund')}
                                className="btn btn-danger btn-sm"
                              >
                                Refund
                              </button>
                            </div>
                          )}
                          {dispute.status === 'resolved' && (
                            <span>
                              {dispute.resolution === 'approve' ? '✅ Approved' : '❌ Refunded'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {banModal.show && (
        <div className="modal-overlay" onClick={() => setBanModal({ show: false, user: null })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Ban User: {banModal.user?.username}</h2>
            <div className="form-group">
              <label>Ban Duration (days)</label>
              <input
                type="number"
                value={banDays}
                onChange={(e) => setBanDays(e.target.value)}
                placeholder="Leave empty for permanent ban"
                min="1"
              />
              <small>Leave empty for permanent ban</small>
            </div>
            <div className="form-group">
              <label>Reason</label>
              <textarea
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Reason for ban"
                rows="3"
              />
            </div>
            <div className="modal-actions">
              <button onClick={handleBanUser} className="btn btn-danger">
                {banDays ? `Ban for ${banDays} days` : 'Permanently Ban'}
              </button>
              <button
                onClick={() => setBanModal({ show: false, user: null })}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {roleModal.show && (
        <div className="modal-overlay" onClick={() => setRoleModal({ show: false, user: null, newRole: '' })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Manage Role: {roleModal.user?.username}</h2>
            <div className="form-group">
              <label>Role</label>
              <select
                value={roleModal.newRole}
                onChange={(e) => setRoleModal({ ...roleModal, newRole: e.target.value })}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="modal-actions">
              <button onClick={handleUpdateRole} className="btn btn-primary">
                Update Role
              </button>
              <button
                onClick={() => setRoleModal({ show: false, user: null, newRole: '' })}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsModal.show && (
        <div className="modal-overlay" onClick={() => setSettingsModal({ show: false, user: null })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Change Settings: {settingsModal.user?.username}</h2>
            <div className="form-group">
              <label>Email Notifications</label>
              <select
                defaultValue={settingsModal.user?.settings?.emailNotifications !== false ? 'enabled' : 'disabled'}
                onChange={(e) => handleUpdateSettings({ emailNotifications: e.target.value === 'enabled' })}
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
            <div className="modal-actions">
              <button
                onClick={() => setSettingsModal({ show: false, user: null })}
                className="btn btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPanel;

