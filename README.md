# Eclipse Client

Launcher de Windows para instalar y abrir el cliente de Minecraft del servidor de amigos. Está hecho con Electron y su interfaz usa el estilo espacial de Eclipse.

## Estado

- Interfaz del launcher, inicio de sesión y ajustes visuales implementados como prototipo.
- Se añadió un backend inicial de cuentas Eclipse para Vercel Functions: registro, inicio de sesión, sesión revocable y consulta del perfil.
- La base usa PostgreSQL en Neon. El esquema está en `database/schema.sql`; todavía debe crearse la base y ejecutarse ese esquema.
- El formulario del launcher ya se conecta a `https://eclipse-cliente.vercel.app`; el token de sesión se cifra con el almacenamiento seguro de Windows mediante Electron.
- Discord usa autorización OAuth con PKCE para vincular la cuenta Eclipse e iniciar sesión con una cuenta Discord ya vinculada. Microsoft sigue pendiente y además debe validar acceso a Minecraft Java.
- El modpack previsto es **New Game 2 43.3.0**, para **Minecraft 1.20.1 con Forge**. La descarga automática aún no está conectada.
- La pantalla de shaders está preparada, pero falta confirmar el mod cargador de shaders compatible con esta versión del pack y escoger los shaders.
- Falta configurar la dirección del servidor.

El repositorio contiene el código del launcher y sus recursos gráficos. No incluye ni aloja los archivos del modpack. Estos deberán obtenerse mediante una vía autorizada de CurseForge o con permiso de sus autores.

## Desplegar sitio y API en Vercel

Importa este repositorio y configura **Root Directory** como `.` (raíz del repositorio), **Framework Preset** como `Other`, sin comando de build y sin carpeta de salida. La página principal está en `index.html` y las funciones están en `api/`, así que ambas quedan bajo la misma raíz.

Crea una base de datos PostgreSQL en Neon, ejecuta `database/schema.sql` en el SQL Editor y configura estas variables privadas en Vercel:

- `DATABASE_URL`: cadena SSL de un usuario de aplicación de Neon con permisos solo sobre las tablas Eclipse (no uses el usuario propietario para la ejecución normal).
- `RATE_LIMIT_PEPPER`: valor aleatorio largo (mínimo 32 bytes), distinto en cada entorno.

Después del despliegue, los endpoints de cuenta estarán en `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/link-discord` y `/api/auth/discord-login`. En el Portal de Discord, agrega como OAuth2 Redirect URI `http://127.0.0.1:53682/oauth/discord`. El launcher usa PKCE y no lleva un secreto de Discord. El launcher llama los endpoints desde el proceso principal de Electron. El token de sesión no se expone al renderer y se guarda cifrado en el perfil local de Windows.

## Requisitos

- Windows
- Node.js LTS

## Ejecutar en desarrollo

```powershell
npm install
npm start
```

## Crear instalador de Windows

```powershell
npm run build:win
```

El instalador se genera en la carpeta `release`.





