# ==============================================================================
# PETLINK Backend — Dockerfile multi-etapa para producción (NestJS + Prisma 7)
# ==============================================================================

FROM node:20-alpine AS builder
WORKDIR /app

# Instalar dependencias completas (incluye prisma CLI y @nestjs/cli) y generar Prisma Client
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# Copiar código fuente (excluyendo .env, node_modules, dist y backups vía .dockerignore) y compilar
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Instalar exclusivamente dependencias de producción sin ejecutar scripts de desarrollo
# (postinstall ejecuta `prisma generate`, que depende de prisma en devDependencies).
# El cliente Prisma 7 generado y compilado se copia desde la etapa builder en ./dist/generated/prisma.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts \
  && npm cache clean --force \
  && mkdir -p /app/backups \
  && chown node:node /app/backups \
  && chmod 700 /app/backups

COPY --from=builder /app/dist ./dist

# Ejecutar el contenedor con el usuario no privilegiado provisto por Node
USER node

EXPOSE 3000
CMD ["node", "dist/main.js"]
