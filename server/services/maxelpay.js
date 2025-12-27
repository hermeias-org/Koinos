const maxelpayCheckout = require('maxelpay-js');

class MaxelPayService {
  constructor() {
    // Trim whitespace from keys to prevent issues
    this.apiKey = (process.env.MAXELPAY_API_KEY || '').trim();
    this.secretKey = (process.env.MAXELPAY_SECRET_KEY || '').trim();
    this.environment = (process.env.MAXELPAY_ENVIRONMENT || 'stg').trim();
    this.websiteUrl = process.env.WEBSITE_URL || 'http://localhost:3000';
    
    // Validate configuration on initialization
    this.validateConfig();
    
    // Log configuration on startup (masked for security)
    console.log('MaxelPay Service initialized:', {
      apiKeySet: !!this.apiKey,
      apiKeyLength: this.apiKey.length,
      secretKeySet: !!this.secretKey,
      secretKeyLength: this.secretKey.length,
      environment: this.environment,
      configured: this.isConfigured()
    });
  }

  /**
   * Validate that required configuration is present
   * @throws {Error} If configuration is invalid
   */
  validateConfig() {
    if (!this.apiKey || this.apiKey.trim() === '') {
      console.warn('WARNING: MAXELPAY_API_KEY is not set. Payment functionality will not work.');
    }
    if (!this.secretKey || this.secretKey.trim() === '') {
      console.warn('WARNING: MAXELPAY_SECRET_KEY is not set. Payment functionality will not work.');
    }
  }

  /**
   * Check if service is properly configured
   * @returns {boolean} True if service is configured
   */
  isConfigured() {
    return !!(this.apiKey && this.apiKey.trim() !== '' && 
              this.secretKey && this.secretKey.trim() !== '');
  }

  /**
   * Generate checkout URL for payment
   * @param {Object} paymentData - Payment information
   * @param {string} paymentData.orderID - Unique order ID
   * @param {number} paymentData.amount - Payment amount
   * @param {string} paymentData.currency - Currency code (default: USD)
   * @param {string} paymentData.userEmail - Buyer email
   * @param {string} paymentData.userName - Buyer name
   * @param {string} paymentData.redirectUrl - Success redirect URL
   * @param {string} paymentData.cancelUrl - Cancel redirect URL
   * @param {string} paymentData.webhookUrl - Webhook URL for payment notifications
   * @returns {Promise<string>} Checkout URL
   */
  async createCheckout(paymentData) {
    // Validate configuration before proceeding
    if (!this.isConfigured()) {
      const error = new Error('MaxelPay service is not configured. Please set MAXELPAY_API_KEY and MAXELPAY_SECRET_KEY environment variables.');
      console.error('MaxelPay configuration error:', error.message);
      throw error;
    }

    // Validate required payment data
    if (!paymentData.orderID) {
      throw new Error('Order ID is required for checkout');
    }
    if (!paymentData.amount || paymentData.amount <= 0) {
      throw new Error('Valid payment amount is required');
    }
    if (!paymentData.userEmail) {
      throw new Error('User email is required for checkout');
    }

    try {
      const payload = {
        orderID: paymentData.orderID,
        amount: paymentData.amount.toString(),
        currency: paymentData.currency || 'USD',
        timestamp: Math.floor(Date.now() / 1000),
        userEmail: paymentData.userEmail,
        userName: paymentData.userName,
        redirectUrl: paymentData.redirectUrl || `${this.websiteUrl}/payment/success`,
        websiteUrl: this.websiteUrl,
        cancelUrl: paymentData.cancelUrl || `${this.websiteUrl}/payment/cancel`,
        siteName: 'Koinos',
        webhookUrl: paymentData.webhookUrl || `${this.websiteUrl.replace('3000', '5000')}/api/webhooks/maxelpay`
      };

      console.log('Creating MaxelPay checkout for order:', paymentData.orderID, 'Amount:', paymentData.amount);
      console.log('MaxelPay payload:', JSON.stringify(payload, null, 2));
      console.log('MaxelPay config:', {
        apiKey: this.apiKey ? `${this.apiKey.substring(0, 10)}...` : 'NOT SET',
        secretKey: this.secretKey ? 'SET' : 'NOT SET',
        environment: this.environment
      });

      // Validate that maxelpayCheckout is a function
      if (typeof maxelpayCheckout !== 'function') {
        throw new Error(`maxelpayCheckout is not a function. Type: ${typeof maxelpayCheckout}`);
      }

      let checkoutUrl;
      try {
        // Ensure keys are trimmed before passing to API
        const trimmedApiKey = this.apiKey.trim();
        const trimmedSecretKey = this.secretKey.trim();
        const trimmedEnvironment = this.environment.trim();
        
        console.log('Calling MaxelPay API with:', {
          apiKeyLength: trimmedApiKey.length,
          secretKeyLength: trimmedSecretKey.length,
          environment: trimmedEnvironment,
          orderID: payload.orderID,
          amount: payload.amount
        });
        
        checkoutUrl = await maxelpayCheckout(
          payload,
          trimmedApiKey,
          trimmedSecretKey,
          trimmedEnvironment
        );
      } catch (apiError) {
        // If the API call itself throws an error, wrap it with more context
        console.error('MaxelPay API call error:', {
          error: apiError.message,
          stack: apiError.stack,
          name: apiError.name,
          apiKeyLength: this.apiKey.length,
          secretKeyLength: this.secretKey.length,
          environment: this.environment
        });
        
        // Provide more helpful error messages
        if (apiError.message && apiError.message.includes('Invalid API key')) {
          throw new Error(`MaxelPay API error: Invalid API key. Please verify your API key in the MaxelPay dashboard and ensure it matches the ${this.environment} environment.`);
        }
        
        throw new Error(`MaxelPay API call failed: ${apiError.message}`);
      }

      console.log('MaxelPay checkout response type:', typeof checkoutUrl);
      console.log('MaxelPay checkout response:', checkoutUrl);

      // Check if the response is an error object
      if (checkoutUrl && typeof checkoutUrl === 'object') {
        if (checkoutUrl.error || checkoutUrl.message) {
          const errorMsg = checkoutUrl.error || checkoutUrl.message || 'Unknown error from MaxelPay';
          throw new Error(`MaxelPay API error: ${errorMsg}`);
        }
        // If it's an object but not an error, try to extract URL
        // MaxelPay returns the URL in various possible properties
        const url = checkoutUrl.result || checkoutUrl.url || checkoutUrl.checkoutUrl || checkoutUrl.checkout_url;
        if (url && typeof url === 'string' && url.trim() !== '') {
          console.log('MaxelPay checkout URL extracted from response object');
          return url;
        }
      }

      if (!checkoutUrl || typeof checkoutUrl !== 'string' || checkoutUrl.trim() === '') {
        throw new Error(`Invalid checkout URL received from MaxelPay. Received type: ${typeof checkoutUrl}, value: ${JSON.stringify(checkoutUrl)}`);
      }

      console.log('MaxelPay checkout URL created successfully for order:', paymentData.orderID);
      return checkoutUrl;
    } catch (error) {
      console.error('MaxelPay checkout error:', {
        orderID: paymentData.orderID,
        amount: paymentData.amount,
        error: error.message,
        stack: error.stack
      });
      throw new Error(`Failed to create checkout: ${error.message}`);
    }
  }

  /**
   * Verify webhook signature (if MaxelPay provides signature verification)
   * @param {Object} webhookData - Webhook payload
   * @param {string} signature - Webhook signature
   * @returns {boolean} True if signature is valid
   */
  verifyWebhookSignature(webhookData, signature) {
    // Implement signature verification if MaxelPay provides it
    // For now, we'll rely on webhook secret in environment
    const webhookSecret = process.env.WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.warn('WEBHOOK_SECRET not set, skipping signature verification');
      return true; // Allow in development
    }
    
    // Add signature verification logic here when MaxelPay documentation is available
    return true;
  }

  /**
   * Process webhook notification
   * @param {Object} webhookData - Webhook payload
   * @returns {Object} Processed payment data
   */
  processWebhook(webhookData) {
    if (!webhookData || typeof webhookData !== 'object') {
      console.error('Invalid webhook data received:', webhookData);
      throw new Error('Invalid webhook data format');
    }

    // Extract payment information from webhook
    // Adjust based on actual MaxelPay webhook structure
    const processedData = {
      orderID: webhookData.orderID || webhookData.order_id || webhookData.orderId,
      status: webhookData.status || webhookData.payment_status || webhookData.paymentStatus,
      amount: webhookData.amount ? parseFloat(webhookData.amount) : null,
      currency: webhookData.currency || 'USD',
      transactionId: webhookData.transactionId || webhookData.transaction_id || webhookData.transactionID,
      timestamp: webhookData.timestamp || webhookData.created_at || new Date().toISOString()
    };

    // Validate required fields
    if (!processedData.orderID) {
      console.error('Webhook missing orderID:', webhookData);
      throw new Error('Webhook data missing orderID');
    }

    // Normalize status to lowercase for easier comparison
    if (processedData.status) {
      processedData.status = processedData.status.toLowerCase();
    }

    console.log('Processed webhook data:', {
      orderID: processedData.orderID,
      status: processedData.status,
      amount: processedData.amount
    });

    return processedData;
  }
}

module.exports = new MaxelPayService();

