# Deployment Guide

This guide covers multiple deployment options for Koinos.

## 🚀 Quick Deploy Options

### Option 1: Docker (Recommended for Local/Server)

**One-command deployment:**

```bash
docker-compose up -d
```

The application will be available at `http://localhost:5000`

**To stop:**
```bash
docker-compose down
```

**To rebuild:**
```bash
docker-compose up -d --build
```

### Option 2: Cloud Platforms

Deploy to any cloud platform that supports Node.js applications:

**Requirements:**
- Node.js 18+ runtime
- Set environment variables (see Environment Variables section)
- Persistent storage for `server/data/` directory (if using JSON file storage)
- Build command: `cd client && npm install && npm run build && cd ../server && npm install`
- Start command: `cd server && node index.js`

Most platforms will auto-detect Node.js projects. Follow your platform's deployment guidelines.

## 🔧 Environment Variables

Create a `.env` file in the `server` directory:

```env
PORT=5000
NODE_ENV=production
JWT_SECRET=your-very-secure-secret-key-here
CORS_ORIGIN=https://your-frontend-domain.com
```

**Important:** Generate a secure JWT_SECRET:
```bash
# On Linux/Mac
openssl rand -base64 32

# Or use an online generator
```

## 📦 Build Commands

### Local Development:
```bash
npm run dev
```

### Production Build:
```bash
# Build frontend
cd client
npm run build

# Start server
cd ../server
npm start
```

### Docker Build:
```bash
docker build -t koinos .
docker run -p 5000:5000 -e JWT_SECRET=your-secret koinos
```

## 🌐 Deployment Notes

### Docker (Recommended)
- Best for VPS/own server
- Full control
- Easy scaling with Docker Compose
- Works everywhere Docker runs

### Cloud Platforms
- Most platforms auto-detect Node.js projects
- Ensure persistent storage for `server/data/` directory
- Configure environment variables in platform dashboard
- Set proper CORS origins for your frontend domain

## 🔒 Security Checklist

Before deploying to production:

- [ ] Change `JWT_SECRET` to a secure random string
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS origins properly
- [ ] Use HTTPS (most platforms provide this)
- [ ] Consider migrating from JSON files to a database
- [ ] Set up proper error logging
- [ ] Add rate limiting
- [ ] Enable CORS only for your frontend domain

## 🗄️ Database Migration

For production, consider migrating from JSON files to a database:

1. **MongoDB** (easiest migration)
2. **PostgreSQL** (more robust)
3. **SQLite** (simple, file-based)

Update `server/index.js` to use your chosen database instead of JSON files.

## 📊 Monitoring

Consider adding:
- Error tracking (Sentry)
- Analytics (Google Analytics, Plausible)
- Uptime monitoring (UptimeRobot, Pingdom)

## 🆘 Troubleshooting

**Port already in use:**
```bash
# Change PORT in .env or docker-compose.yml
```

**CORS errors:**
- Update `CORS_ORIGIN` environment variable
- Or modify `server/index.js` CORS settings

**Data not persisting:**
- Ensure data directory is mounted (Docker volumes)
- Check disk persistence settings on your cloud platform

**Build fails:**
- Check Node.js version (requires 18+)
- Verify all dependencies are in package.json
- Check build logs for specific errors

## 🎯 Recommended Setup

**For beginners:** Any cloud platform with auto-deploy
**For production:** Docker on VPS (DigitalOcean, Linode, AWS, etc.)
**For development:** Docker or local Node.js setup

