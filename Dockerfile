# - Install dependencies only when needed
FROM node:16-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json tsconfg*.json ./
RUN npm ci

# Build Resouces
FROM node:16-alpine AS builder
ARG APP_NAME
ENV APP_NAME=${APP_NAME:-trn-staking-dashboard-api}
WORKDIR /app
COPY --from=base /app/node_modules ./node_modules
COPY . .
RUN echo "Building ${APP_NAME}"
RUN npm run build ${APP_NAME}
# RUN if [ "$APP_NAME" = "trn-staking-dashboard-api" ]; then cp /app/apps/${APP_NAME}/src/schema.graphql  ./dist/apps/${APP_NAME}/; fi

# If the views directory exists, copy it to a temporary location
RUN mkdir -p "/tmp/views";
RUN [ -d "/app/dist/apps/${APP_NAME}/views" ] && cp -r "/app/dist/apps/${APP_NAME}/views/." "/tmp/views" || true

# Production image, copy all the files and run
FROM node:16-alpine AS runner
ARG APP_NAME
ENV APP_NAME=${APP_NAME:-trn-staking-dashboard-api}
WORKDIR /app

ENV NODE_ENV=production

RUN echo "Running ${APP_NAME}"

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist/apps/${APP_NAME}/* ./
# Copy the views directory from the temporary location (if it was copied)
COPY --from=builder /tmp/views ./views/

# CMD [ "node", "main.js" ]
CMD [ "node", "--max_old_space_size=4096", "main.js" ]
