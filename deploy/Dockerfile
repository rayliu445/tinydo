# TinyDo Web 版镜像：构建前端 → nginx 托管
#
#   docker build -t tinydo-web .
#   docker run -d --name tinydo-web -p 80:80 tinydo-web
#
# 服务器上用 deploy/docker-compose.yml 的话不需要这个镜像：
# 那边是 nginx 直接挂载 /opt/projects/tinydo/web（CI 构建产物）。

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
