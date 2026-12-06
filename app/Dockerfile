FROM node:22-alpine

WORKDIR /usr/src/app

# Install dependencies first so Docker can cache this layer
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

ENV NODE_ENV=production
EXPOSE 3000

USER node
CMD ["npm", "start"]
