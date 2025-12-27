# Environment Variables Setup

## MaxelPay Configuration

Create a `.env` file in the `server` directory with the following variables:

```env
# MaxelPay Configuration
MAXELPAY_API_KEY=your-maxelpay-api-key-here
MAXELPAY_SECRET_KEY=your-maxelpay-secret-key-here
MAXELPAY_ENVIRONMENT=stg

# Application URLs
WEBSITE_URL=http://localhost:3000
API_URL=http://localhost:5000

# JWT Secret (change in production)
JWT_SECRET=your-secret-key-change-in-production

# Escrow Configuration
ESCROW_HOLD_DAYS=14

# Platform Fee (0.75% = 0.0075)
PLATFORM_FEE_RATE=0.0075

# Webhook Secret (optional, for webhook signature verification)
WEBHOOK_SECRET=

# CORS Configuration
CORS_ORIGIN=*

# Server Port
PORT=5000
```

## Setup Instructions

1. Navigate to the `server` directory
2. Create a file named `.env`
3. Copy the configuration above into the `.env` file
4. Update the following values for your environment:
   - `WEBSITE_URL`: Your frontend URL (e.g., `https://yourdomain.com` for production)
   - `API_URL`: Your backend API URL (e.g., `https://api.yourdomain.com` for production)
   - `JWT_SECRET`: Generate a strong random secret for production
   - `MAXELPAY_ENVIRONMENT`: Change to `prod` when ready for production

## Important Notes

- **Never commit the `.env` file to version control**
- The `.env` file should already be in `.gitignore`
- For production, use strong, randomly generated secrets
- Update `WEBSITE_URL` and `API_URL` to your actual domain names when deploying

## MaxelPay Environment

- `stg` = Staging/Test environment (use for development and testing)
- `prod` = Production environment (use for live transactions)

Make sure your MaxelPay account is set up for the environment you're using!

