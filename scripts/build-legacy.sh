#!/usr/bin/env bash
# Compila una versión anterior de KimiGo en dist/<carpeta> para compararla con la actual en el
# mismo dominio (temporal: prueba del audio en el móvil, KG-11). Uso: scripts/build-legacy.sh <commit completo> <carpeta>
# Aislamiento: base de datos propia ('kimigo-<carpeta>') y nube desactivada, para que no lea ni
# sobrescriba el progreso de la versión actual ni el de la cuenta.
set -euo pipefail
SHA="$1"
NAME="$2"
ROOT="$(git rev-parse --show-toplevel)"
OUT="$ROOT/dist/$NAME"
WT="$(mktemp -d)/kimigo-$NAME"

git -C "$ROOT" cat-file -e "$SHA^{commit}" 2>/dev/null || git -C "$ROOT" fetch --no-tags --depth=1 origin "$SHA"
git -C "$ROOT" worktree add --detach "$WT" "$SHA"
trap 'git -C "$ROOT" worktree remove --force "$WT"' EXIT

cd "$WT"
# datos locales aparte
sed -i "s/constructor(name = 'kimigo')/constructor(name = 'kimigo-$NAME')/" src/db/index.ts
grep -q "kimigo-$NAME" src/db/index.ts
# sin cuenta ni sincronización: dirección inexistente y otra clave de sesión
cat > src/engines/cloud/config.ts <<TS
export const SUPABASE_URL = 'https://kimigo-$NAME.invalid';
export const SUPABASE_KEY = 'sin-nube';
export const SESSION_KEY = 'sb-kimigo-$NAME-auth-token';
TS
# que no se confunda con la app instalada
sed -i "s/short_name: 'KimiGo',/short_name: 'KimiGo $NAME',/" vite.config.ts

npm ci --no-audit --no-fund
npx vite build --outDir "$OUT" --emptyOutDir
echo "✓ $SHA en $OUT"
