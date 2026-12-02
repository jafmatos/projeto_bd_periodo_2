#!/bin/sh
set -e

echo "[Backend] Aplicando migrations do Prisma..."
npx prisma migrate deploy

if [ "$AUTO_SEED" = "true" ]; then
  echo "[Backend] Executando seed inicial (idempotente)..."
  npm run seed
fi

echo "[Backend] Iniciando servidor..."
exec npm start
