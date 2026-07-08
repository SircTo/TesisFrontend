# --- Etapa 1: compilar la app Angular ---
FROM node:16-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Etapa 2: servir con Nginx (archivos estáticos + proxy a la API) ---
FROM nginx:alpine

# Configuración de Nginx (SPA + proxy /api al backend).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copia el build de Angular al directorio que sirve Nginx.
COPY --from=build /app/dist/sjmr-frontend/ /usr/share/nginx/html/

EXPOSE 80
