import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Rating.css';

function Rating({ userId, showForm = true }) {
  const { user: currentUser } = useAuth();
  const [ratings, setRatings] = useState([]);
  const [ratingStats, setRatingStats] = useState(null);
  const [myRating, setMyRating] = useState(null);
  const [showRatingForm, setShowRatingForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRatings();
    fetchRatingStats();
    if (currentUser && currentUser.id !== userId) {
      fetchMyRating();
    }
  }, [userId, currentUser]);

  const fetchRatings = async () => {
    try {
      const response = await axios.get(`/api/ratings/user/${userId}`);
      setRatings(response.data);
    } catch (error) {
      console.error('Error fetching ratings:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRatingStats = async () => {
    try {
      const response = await axios.get(`/api/ratings/user/${userId}/average`);
      setRatingStats(response.data);
    } catch (error) {
      console.error('Error fetching rating stats:', error);
    }
  };

  const fetchMyRating = async () => {
    try {
      const response = await axios.get(`/api/ratings/user/${userId}/my-rating`);
      if (response.data) {
        setMyRating(response.data);
        setRating(response.data.rating);
        setComment(response.data.comment);
      }
    } catch (error) {
      console.error('Error fetching my rating:', error);
    }
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      alert('Please login to rate users');
      return;
    }

    try {
      await axios.post('/api/ratings', {
        userId,
        rating,
        comment: comment.trim()
      });
      
      await fetchRatings();
      await fetchRatingStats();
      await fetchMyRating();
      setShowRatingForm(false);
      alert(myRating ? 'Rating updated!' : 'Rating submitted!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to submit rating');
    }
  };

  const renderStars = (value, interactive = false, onChange = null) => {
    return (
      <div className="star-rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            className={`star ${star <= value ? 'filled' : ''} ${interactive ? 'interactive' : ''}`}
            onClick={() => interactive && onChange && onChange(star)}
            onMouseEnter={() => interactive && onChange && onChange(star)}
          >
            ★
          </span>
        ))}
      </div>
    );
  };

  if (loading) {
    return <div className="loading">Loading ratings...</div>;
  }

  return (
    <div className="rating-section">
      <div className="rating-header">
        <h3>User Ratings</h3>
        {ratingStats && (
          <div className="rating-summary">
            <div className="average-rating">
              <span className="rating-number">{ratingStats.average}</span>
              {renderStars(Math.round(ratingStats.average))}
              <span className="rating-count">({ratingStats.count} {ratingStats.count === 1 ? 'rating' : 'ratings'})</span>
            </div>
            {ratingStats.count > 0 && (
              <div className="rating-distribution">
                {[5, 4, 3, 2, 1].map(star => (
                  <div key={star} className="distribution-row">
                    <span>{star}★</span>
                    <div className="distribution-bar">
                      <div
                        className="distribution-fill"
                        style={{
                          width: `${(ratingStats.distribution[star] / ratingStats.count) * 100}%`
                        }}
                      />
                    </div>
                    <span>{ratingStats.distribution[star]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showForm && currentUser && currentUser.id !== userId && (
        <div className="rating-form-section">
          {!showRatingForm && !myRating ? (
            <button
              onClick={() => setShowRatingForm(true)}
              className="btn btn-primary"
            >
              Rate This User
            </button>
          ) : (
            <form onSubmit={handleSubmitRating} className="rating-form">
              <h4>{myRating ? 'Update Your Rating' : 'Rate This User'}</h4>
              <div className="form-group">
                <label>Rating</label>
                <div className="star-input">
                  {renderStars(rating, true, setRating)}
                  <span className="rating-value">{rating} out of 5</span>
                </div>
              </div>
              <div className="form-group">
                <label>Comment (optional)</label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience..."
                  rows="4"
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {myRating ? 'Update Rating' : 'Submit Rating'}
                </button>
                {showRatingForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRatingForm(false);
                      if (myRating) {
                        setRating(myRating.rating);
                        setComment(myRating.comment);
                      }
                    }}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      <div className="ratings-list">
        <h4>All Ratings ({ratings.length})</h4>
        {ratings.length === 0 ? (
          <p className="no-ratings">No ratings yet</p>
        ) : (
          <div className="ratings">
            {ratings.map((ratingItem) => (
              <div key={ratingItem.id} className="rating-item">
                <div className="rating-item-header">
                  <div>
                    <strong>{ratingItem.rater?.username || 'Anonymous'}</strong>
                    {renderStars(ratingItem.rating)}
                  </div>
                  <span className="rating-date">
                    {new Date(ratingItem.updatedAt || ratingItem.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {ratingItem.comment && (
                  <p className="rating-comment">{ratingItem.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Rating;

