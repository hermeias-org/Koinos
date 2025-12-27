import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './ChatMonitor.css';

function ChatMonitor() {
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConversations();
    // Poll for updates every 3 seconds
    const interval = setInterval(fetchConversations, 3000);
    return () => clearInterval(interval);
  }, [showFlaggedOnly]);

  useEffect(() => {
    if (selectedConversation) {
      fetchConversationMessages(selectedConversation.id);
      const interval = setInterval(() => {
        fetchConversationMessages(selectedConversation.id);
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [selectedConversation]);

  const fetchConversations = async () => {
    try {
      const params = new URLSearchParams();
      if (showFlaggedOnly) {
        params.append('flagged', 'true');
      }
      const response = await axios.get(`/api/admin/conversations?${params}`);
      setConversations(response.data);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConversationMessages = async (conversationId) => {
    try {
      const response = await axios.get(`/api/admin/chats/${conversationId}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const handleFlagMessage = async (messageId) => {
    try {
      await axios.post(`/api/admin/chats/${messageId}/flag`);
      fetchConversationMessages(selectedConversation.id);
    } catch (error) {
      alert('Failed to flag message');
    }
  };

  const handleUnflagMessage = async (messageId) => {
    try {
      await axios.post(`/api/admin/chats/${messageId}/unflag`);
      fetchConversationMessages(selectedConversation.id);
    } catch (error) {
      alert('Failed to unflag message');
    }
  };

  const filteredConversations = conversations.filter(conv => {
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        conv.user1?.username?.toLowerCase().includes(searchLower) ||
        conv.user2?.username?.toLowerCase().includes(searchLower) ||
        conv.product?.title?.toLowerCase().includes(searchLower) ||
        conv.lastMessage?.content?.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  if (loading && conversations.length === 0) {
    return <div className="loading">Loading conversations...</div>;
  }

  return (
    <div className="chat-monitor">
      <div className="chat-monitor-header">
        <h2>Chat Monitoring</h2>
        <div className="chat-monitor-filters">
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <label>
            <input
              type="checkbox"
              checked={showFlaggedOnly}
              onChange={(e) => setShowFlaggedOnly(e.target.checked)}
            />
            Show flagged only
          </label>
        </div>
      </div>

      <div className="chat-monitor-layout">
        <div className="conversations-list">
          <h3>Conversations ({filteredConversations.length})</h3>
          {filteredConversations.length === 0 ? (
            <p>No conversations found</p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className={`conversation-item ${
                  selectedConversation?.id === conv.id ? 'active' : ''
                } ${conv.flaggedCount > 0 ? 'has-flags' : ''}`}
                onClick={() => setSelectedConversation(conv)}
              >
                <div className="conversation-header">
                  <div>
                    <strong>
                      {conv.user1?.username} ↔ {conv.user2?.username}
                    </strong>
                    {conv.flaggedCount > 0 && (
                      <span className="flag-badge">{conv.flaggedCount} flagged</span>
                    )}
                  </div>
                  <small>{new Date(conv.lastMessage.createdAt).toLocaleString()}</small>
                </div>
                {conv.product && (
                  <div className="conversation-product">
                    Product: {conv.product.title}
                  </div>
                )}
                <div className="conversation-preview">
                  {conv.lastMessage.content.substring(0, 100)}
                  {conv.lastMessage.content.length > 100 && '...'}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="messages-view">
          {selectedConversation ? (
            <>
              <div className="messages-header">
                <h3>
                  {selectedConversation.user1?.username} ↔{' '}
                  {selectedConversation.user2?.username}
                </h3>
                {selectedConversation.product && (
                  <p>Product: {selectedConversation.product.title}</p>
                )}
              </div>
              <div className="messages-list">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`message-item ${msg.flagged ? 'flagged' : ''}`}
                  >
                    <div className="message-header">
                      <strong>{msg.sender?.username || 'Unknown'}</strong>
                      <span className="message-time">
                        {new Date(msg.createdAt).toLocaleString()}
                      </span>
                      {msg.flagged && <span className="flag-indicator">⚠️ Flagged</span>}
                    </div>
                    <div className="message-content">{msg.content}</div>
                    <div className="message-meta">
                      <small>IP: {msg.ipAddress || 'N/A'}</small>
                      <div className="message-actions">
                        {msg.flagged ? (
                          <button
                            onClick={() => handleUnflagMessage(msg.id)}
                            className="btn btn-sm btn-success"
                          >
                            Unflag
                          </button>
                        ) : (
                          <button
                            onClick={() => handleFlagMessage(msg.id)}
                            className="btn btn-sm btn-warning"
                          >
                            Flag
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="no-selection">
              Select a conversation to view messages
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ChatMonitor;

