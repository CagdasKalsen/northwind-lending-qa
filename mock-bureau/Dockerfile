FROM node:22-alpine

WORKDIR /usr/src/mock-bureau

# No dependencies: plain Node http module
COPY src ./src

ENV NODE_ENV=production
EXPOSE 3001

USER node
CMD ["node", "src/server.js"]
