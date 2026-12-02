# Eclipse Client

Launcher de Windows para instalar y abrir el cliente de Minecraft del servidor de amigos. Está hecho con Electron y su interfaz usa el estilo espacial de Eclipse.

## Estado

- Interfaz del launcher, inicio de sesión y ajustes visuales implementados como prototipo.
- El modpack previsto es **New Game 2 43.3.0**, para **Minecraft 1.20.1 con Forge**. La descarga automática aún no está conectada.
- La pantalla de shaders está preparada, pero falta confirmar el mod cargador de shaders compatible con esta versión del pack y escoger los shaders.
- El inicio de sesión de Eclipse, Microsoft y Discord todavía requiere backend y OAuth.
- Falta configurar la dirección del servidor.

El repositorio contiene el código del launcher y sus recursos gráficos. No incluye ni aloja los archivos del modpack. Estos deberán obtenerse mediante una vía autorizada de CurseForge o con permiso de sus autores.

## Sitio web

La página pública está en `index.html` en la raíz del repositorio. En Vercel, usa **`.`** como Root Directory y **Other** como framework; deja vacíos el comando de build y la carpeta de salida. Así Vercel encuentra la página al entrar a `/`. La carpeta `website/` conserva una copia anterior.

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

