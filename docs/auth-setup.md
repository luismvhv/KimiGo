# Cuenta con Google y sincronización (Supabase)

Proyecto de Supabase: **kimigo** (`frbrbxekdfloaptyyghl`, región eu-west-3, organización EcoDeck).
Tabla `public.progress` con RLS: cada usuario solo lee y escribe sus filas (migración `progress_sync`).

## Configuración (una vez, la hace el propietario)

### 1. Google Cloud Console — credenciales OAuth
1. https://console.cloud.google.com/ → crea (o elige) un proyecto, p. ej. «KimiGo».
2. **APIs y servicios → Pantalla de consentimiento de OAuth** (Google Auth Platform → Branding):
   - Tipo de usuario: **Externo**. Nombre de la app: KimiGo. Correo de asistencia: el tuyo.
   - Dominios autorizados: `supabase.co` (y `github.io` si lo pide).
   - Ámbitos: los básicos (`openid`, `email`, `profile`). No hace falta verificación.
   - **Audiencia**: mientras esté «En pruebas», añade tu cuenta (y la de quien quieras) como usuario de prueba, o pulsa «Publicar app».
3. **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**:
   - Orígenes de JavaScript autorizados: `https://luismvhv.github.io`
   - URI de redireccionamiento autorizados: `https://frbrbxekdfloaptyyghl.supabase.co/auth/v1/callback`
4. Copia el **ID de cliente** y el **secreto de cliente**.

### 2. Supabase — proveedor Google
1. https://supabase.com/dashboard/project/frbrbxekdfloaptyyghl/auth/providers → **Google** → activar.
2. Pega el ID de cliente y el secreto. Guardar.

### 3. Supabase — URLs de vuelta
https://supabase.com/dashboard/project/frbrbxekdfloaptyyghl/auth/url-configuration
- **Site URL**: `https://luismvhv.github.io/KimiGo/`
- **Redirect URLs**: `https://luismvhv.github.io/KimiGo/**` y, para desarrollo, `http://localhost:5173/**`

## Cómo funciona
- La cuenta es **opcional**. Sin sesión, la app es local como siempre y no descarga el cliente de Supabase.
- Login: `signInWithOAuth({ provider: 'google' })` con flujo **PKCE** (vuelve con `?code=`, que no choca con el router por `#`).
- Sincronización (`src/app/sync.ts`): los ganchos de Dexie apuntan cada cambio en una cola; se sube a los 4 s, al ocultar la app, al recuperar conexión y cada 5 min. Al bajar, cada registro se **fusiona** (`src/core/sync/merge.ts`) para no perder progreso: tarjetas con más repasos, etapa de escritura más avanzada, unión de unidades y lecciones, máximos de notas y minutos. La primera vez de una cuenta en un dispositivo se suben todos los datos locales y se fusionan con los de la nube.
- Borrar el progreso en Ajustes solo afecta al dispositivo.
