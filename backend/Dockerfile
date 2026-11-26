FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN if [ -f package-lock.json ]; then npm ci --workspace backend; else npm install --workspace backend; fi
COPY backend/ backend/
CMD ["npm", "run", "dev", "--workspace", "backend"]
