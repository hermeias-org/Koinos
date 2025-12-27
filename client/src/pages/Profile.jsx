import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import Rating from '../components/Rating';
import './Profile.css';

function Profile() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ bio: '', location: '' });

  useEffect(() => {
    fetchProfile();
    fetchUserProducts();
  }, [id]);

  const fetchProfile = async () => {
    try {
      const response = await axios.get(`/api/users/${id}`);
      setProfile(response.data);
      setEditData({
        bio: response.data.profile?.bio || '',
        location: response.data.profile?.location || ''
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProducts = async () => {
    try {
      const response = await axios.get(`/api/products?sellerId=${id}`);
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const handleSaveProfile = async () => {
    try {
      await axios.put('/api/users/profile', editData);
      await fetchProfile();
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const isOwnProfile = currentUser && currentUser.id === id;

  if (loading) {
    return <div className="loading">Loading profile...</div>;
  }

  if (!profile) {
    return <div className="container">Profile not found</div>;
  }

  return (
    <div className="profile-page">
      <div className="profile-header container">
        <div className="profile-info">
          <h1>{profile.username}</h1>
          <div className="profile-meta">
            {profile.profile?.location && (
              <p>📍 {profile.profile.location}</p>
            )}
            <p>Member since {new Date(profile.createdAt).toLocaleDateString()}</p>
            <p>{products.length} {products.length === 1 ? 'product' : 'products'} listed</p>
          </div>
          {profile.profile?.bio && (
            <div className="profile-bio">
              <p>{profile.profile.bio}</p>
            </div>
          )}
          {profile.profile?.rating !== undefined && (
            <div className="profile-rating">
              <span className="rating-badge">
                ⭐ {profile.profile.rating.toFixed(1)} 
                {profile.profile.totalRatings && ` (${profile.profile.totalRatings})`}
              </span>
            </div>
          )}
        </div>

        {isOwnProfile && (
          <div className="profile-actions">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="btn btn-primary"
              >
                Edit Profile
              </button>
            ) : (
              <div className="edit-form">
                <div className="form-group">
                  <label>Bio</label>
                  <textarea
                    value={editData.bio}
                    onChange={(e) => setEditData({ ...editData, bio: e.target.value })}
                    rows="4"
                    placeholder="Tell us about yourself..."
                  />
                </div>
                <div className="form-group">
                  <label>Location</label>
                  <input
                    type="text"
                    value={editData.location}
                    onChange={(e) => setEditData({ ...editData, location: e.target.value })}
                    placeholder="City, Country"
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button onClick={handleSaveProfile} className="btn btn-success">
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      fetchProfile();
                    }}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <Rating userId={id} showForm={!isOwnProfile} />

      <div className="profile-products">
        <h2>{isOwnProfile ? 'My Listings' : 'Listings'}</h2>
        {products.length === 0 ? (
          <div className="no-products">No products listed yet</div>
        ) : (
          <div className="products-grid">
            {products.map((product) => (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                className="product-card"
              >
                <div className="product-image">
                  {product.images && product.images.length > 0 ? (
                    <img src={product.images[0]} alt={product.title} />
                  ) : (
                    <div className="placeholder-image">No Image</div>
                  )}
                  {product.status !== 'available' && (
                    <div className="product-badge">{product.status}</div>
                  )}
                </div>
                <div className="product-info">
                  <h3>{product.title}</h3>
                  <p className="product-price">${product.price.toFixed(2)}</p>
                  <p className="product-category">{product.category}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Profile;

