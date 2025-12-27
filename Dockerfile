# Multi-stage build for Koinos

# Stage 1: Build frontend
FROM node:18-alpine AS frontend-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install
COPY client/ ./
RUN npm run build

# Stage 2: Setup backend
FROM node:18-alpine AS backend-setup
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --production

# Stage 3: Final image
FROM node:18-alpine
WORKDIR /app

# Copy backend
COPY --from=backend-setup /app/server ./server
COPY server/index.js ./server/

# Copy frontend build
COPY --from=frontend-builder /app/client/dist ./server/public

# Create data directory
RUN mkdir -p /app/server/data

# Expose port
EXPOSE 5000

# Set environment variables
ENV NODE_ENV=production
ENV PORT=5000

# Start server
CMD ["node", "server/index.js"]

