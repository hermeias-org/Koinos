import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Messages.css';

function Messages() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (selectedConversation) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 3000); // Poll every 3 seconds
      return () => clearInterval(interval);
    }
  }, [selectedConversation]);

  const fetchConversations = async () => {
    try {
      const response = await axios.get('/api/conversations');
      setConversations(response.data);
      if (response.data.length > 0 && !selectedConversation) {
        setSelectedConversation(response.data[0]);
      }
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async () => {
    if (!selectedConversation) return;

    try {
      const response = await axios.get('/api/messages', {
        params: {
          productId: selectedConversation.product?.id || null,
          otherUserId: selectedConversation.otherUser?.id
        }
      });
      setMessages(response.data);

      // Mark messages as read
      if (response.data.length > 0) {
        await axios.put('/api/messages/read', {
          senderId: selectedConversation.otherUser?.id,
          productId: selectedConversation.product?.id || null
        });
        fetchConversations();
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation) return;

    try {
      await axios.post('/api/messages', {
        receiverId: selectedConversation.otherUser.id,
        productId: selectedConversation.product?.id || null,
        content: newMessage
      });
      setNewMessage('');
      fetchMessages();
      fetchConversations();
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  if (loading) {
    return <div className="loading">Loading messages...</div>;
  }

  return (
    <div className="messages-page">
      <h1>Messages</h1>
      <div className="messages-container">
        <div className="conversations-list">
          {conversations.length === 0 ? (
            <div className="no-conversations">No conversations yet</div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`conversation-item ${
                  selectedConversation?.id === conv.id ? 'active' : ''
                }`}
                onClick={() => setSelectedConversation(conv)}
              >
                <div className="conversation-header">
                  <div className="conversation-user">
                    <strong>{conv.otherUser?.username || 'Unknown'}</strong>
                    {conv.unreadCount > 0 && (
                      <span className="unread-badge">{conv.unreadCount}</span>
                    )}
                  </div>
                  <div className="conversation-time">
                    {new Date(conv.lastMessage.createdAt).toLocaleDateString()}
                  </div>
                </div>
                {conv.product && (
                  <div className="conversation-product">
                    Re: {conv.product.title}
                  </div>
                )}
                <div className="conversation-preview">
                  {conv.lastMessage.content.substring(0, 50)}...
                </div>
              </div>
            ))
          )}
        </div>

        <div className="messages-view">
          {selectedConversation ? (
            <>
              <div className="messages-header">
                <div>
                  <h3>{selectedConversation.otherUser?.username}</h3>
                  {selectedConversation.product && (
                    <Link
                      to={`/products/${selectedConversation.product.id}`}
                      className="product-link"
                    >
                      View Product: {selectedConversation.product.title}
                    </Link>
                  )}
                </div>
              </div>

              <div className="messages-list">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`message ${
                      msg.senderId === user.id ? 'sent' : 'received'
                    }`}
                  >
                    <div className="message-content">{msg.content}</div>
                    <div className="message-time">
                      {new Date(msg.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="message-input-form">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="message-input"
                />
                <button type="submit" className="btn btn-primary">
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="no-conversation-selected">
              Select a conversation to start messaging
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Messages;

