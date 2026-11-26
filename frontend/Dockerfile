FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN if [ -f package-lock.json ]; then npm ci --workspace frontend; else npm install --workspace frontend; fi
COPY frontend/ frontend/
CMD ["npm", "run", "dev", "--workspace", "frontend"]
