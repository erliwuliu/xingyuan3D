# 多阶段构建：构建前端静态资源，再用精简 Node 运行时托管 dist + /api/describe
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
# server.mjs 只用 Node 内置模块，无需安装运行期依赖
COPY --from=build /app/dist ./dist
COPY server.mjs ./
COPY server ./server
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server.mjs"]
