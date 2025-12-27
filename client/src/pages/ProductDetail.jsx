import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './ProductDetail.css';

function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showMessageForm, setShowMessageForm] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProduct();
  }, [id]);

  const fetchProduct = async () => {
    try {
      const response = await axios.get(`/api/products/${id}`);
      setProduct(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching product:', error);
      if (error.response?.status === 404) {
        setError('Product not found');
        setProduct(null);
      } else {
        setError('Failed to load product. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (product.sellerId === user.id) {
      setError('You cannot purchase your own product');
      return;
    }

    try {
      // Create escrow transaction
      const transactionResponse = await axios.post('/api/transactions', { productId: id });
      const transactionId = transactionResponse.data.id;

      // Initiate payment and get checkout URL
      const paymentResponse = await axios.post('/api/payments/initiate', { transactionId });
      
      // Redirect to MaxelPay checkout
      window.location.href = paymentResponse.data.checkoutUrl;
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to initiate payment');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    try {
      await axios.post('/api/messages', {
        receiverId: product.sellerId,
        productId: id,
        content: message
      });
      setMessage('');
      setShowMessageForm(false);
      alert('Message sent!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send message');
    }
  };

  if (loading) {
    return <div className="loading">Loading product...</div>;
  }

  if (!product || error === 'Product not found') {
    return (
      <div className="container">
        <div className="error" style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Product not found</h2>
          <p>The product you're looking for doesn't exist or has been removed.</p>
          <button onClick={() => navigate('/products')} className="btn btn-primary">
            Browse Products
          </button>
        </div>
      </div>
    );
  }

  const isOwner = user && product.sellerId === user.id;
  const isAvailable = product.status === 'available';

  return (
    <div className="product-detail">
      <div className="product-detail-container">
        <div className="product-images">
          {product.images && product.images.length > 0 ? (
            <img src={product.images[0]} alt={product.title} />
          ) : (
            <div className="placeholder-image-large">No Image Available</div>
          )}
        </div>

        <div className="product-details">
          <div className="product-header">
            <h1>{product.title}</h1>
            <div className="product-status">{product.status}</div>
          </div>

          <div className="product-price-large">${product.price.toFixed(2)}</div>

          <div className="product-meta">
            <p><strong>Category:</strong> {product.category}</p>
            <p><strong>Listed:</strong> {new Date(product.createdAt).toLocaleDateString()}</p>
            {product.seller && (
              <p>
                <strong>Seller:</strong>{' '}
                <Link to={`/profile/${product.seller.id}`}>
                  {product.seller.username}
                </Link>
              </p>
            )}
          </div>

          <div className="product-description">
            <h3>Description</h3>
            <p>{product.description}</p>
          </div>

          {error && <div className="error">{error}</div>}

          <div className="product-actions">
            {isOwner ? (
              <div>
                <Link to={`/products/${id}/edit`} className="btn btn-secondary">
                  Edit Product
                </Link>
              </div>
            ) : (
              <>
                {isAvailable && (
                  <>
                    <button onClick={handlePurchase} className="btn btn-success btn-large">
                      Purchase Now
                    </button>
                    <button
                      onClick={() => setShowMessageForm(!showMessageForm)}
                      className="btn btn-primary btn-large"
                    >
                      Message Seller
                    </button>
                  </>
                )}
                {!isAvailable && (
                  <div className="unavailable">This product is no longer available</div>
                )}
              </>
            )}
          </div>

          {showMessageForm && (
            <form onSubmit={handleSendMessage} className="message-form">
              <div className="form-group">
                <label>Message to {product.seller?.username}</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask a question about this product..."
                  rows="4"
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductDetail;

