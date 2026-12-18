# Lumina Calendario — Widget de Escritorio para Windows

Widget de escritorio ligero y personalizable construido con **Tauri v2 + React + TypeScript + Vite**, con calendario mensual, agenda diaria de reuniones y pendientes, 4 temas femeninos con opacidad ajustable y persistencia 100% local sin conexión.

## Características
- **Widget sin bordes y transparente:** ventana `decorations: false`, `transparent: true`, `shadow: false` con bordes redondeados y sombra suave en CSS, barra superior arrastrable (`data-tauri-drag-region`), botón **Chincheta / Pin** (`alwaysOnTop`), minimizar, cerrar, memoria de última posición e interruptor **Iniciar con Windows** (`@tauri-apps/plugin-autostart`).
- **Calendario y Agenda diaria (CRUD):** navegación mensual (Lunes a Domingo), botón **Hoy**, indicadores diferenciados para reuniones y pendientes, creación/edición/eliminación con confirmación en línea y tachado de pendientes completados.
- **4 temas femeninos + opacidad:**
  1. *Rose Gold & Crema*
  2. *Lavanda Pastel*
  3. *Boho Terracota*
  4. *Noche Ciruela (Dark Mode)*
  - Tipografías (`Playfair Display` y `Poppins`) empaquetadas localmente para uso sin conexión.
  - Control deslizante de opacidad de fondo (`45%`–`100%`) manteniendo texto legible.
- **Persistencia local:** guarda eventos y preferencias en JSON dentro de `AppData` (`@tauri-apps/plugin-fs`), con respaldo automático en `localStorage`.
- **Actualizaciones automáticas:** verifica versiones firmadas desde GitHub Releases (`@tauri-apps/plugin-updater`) y actualiza con un clic sin desinstalar ni perder datos.

## Publicar una nueva versión automática

1. Actualiza la versión (ej. `1.1.0`) en `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
2. Haz commit y publica el tag correspondiente:
   ```powershell
   git add .
   git commit -m "chore: release v1.1.0"
   git tag v1.1.0
   git push origin main --tags
   ```
3. GitHub Actions compilará el instalador firmado `.exe` y `latest.json`, y todos los widgets instalados ofrecerán la actualización automáticamente.

## Comandos principales

```powershell
# Instalar dependencias
npm install

# Ejecutar el widget en modo desarrollo (Tauri + Vite)
npm run tauri dev

# Generar el instalador de Windows (.exe NSIS)
npm run tauri build

# Validaciones de calidad
npm run typecheck
npm run lint
npm test
npm run build
```

> El instalador generado queda en `src-tauri/target/release/bundle/nsis/`.
