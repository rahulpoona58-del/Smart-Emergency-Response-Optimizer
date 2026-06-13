FROM node:18-alpine AS builder

WORKDIR /app

# Install dependencies first for cache layer
COPY package.json ./
RUN npm install

# Copy source
COPY . .

# Run compilation
RUN npm run build

FROM node:18-alpine AS runner

WORKDIR /app

# Copy built assets
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public

EXPOSE 3000

# Start production next server
CMD ["npm", "start"]
