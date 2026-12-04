# Etapa de build
FROM node:20.11.0-alpine AS build
WORKDIR /app

# Instala exatamente as versões do package-lock.json
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Endereço do backend, embutido no build (o Easypanel envia como build arg)
ARG REACT_APP_API_URL
ENV REACT_APP_API_URL=$REACT_APP_API_URL

COPY . .
RUN npm run build

# Etapa para servir os arquivos estáticos com o Nginx
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
