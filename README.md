# ModelPulse Catalog

Repositorio mínimo para generar y publicar `catalog.json` automáticamente cada 6 horas usando **GitHub Actions + GitHub Pages** (100% gratis y sin depender de tu Mac).

## Cómo activarlo en GitHub

1. Crea un repositorio nuevo llamado **`modelpulse-catalog`** (público para que GitHub Pages sea gratuito).
2. Sube el contenido de esta carpeta al repositorio.
3. Ve a **Settings → Pages → Build and deployment → Source** y elige **GitHub Actions**.
4. Ve a **Actions → Update ModelPulse Catalog → Run workflow** para generar la primera versión.
5. Tu URL pública quedará lista en:
   ```text
   https://<tu-usuario>.github.io/modelpulse-catalog/catalog.json
   ```

## Proveedores adicionales opcionales

El script ya consulta **OpenRouter** (sin clave) e incluye soporte opcional para **Groq**. Si agregas `GROQ_API_KEY` en **Settings → Secrets and variables → Actions**, también se incluirán automáticamente sus modelos gratuitos en la próxima ejecución.

## Probar localmente

```bash
node scripts/build-catalog.mjs
```

Genera `public/catalog.json`.
