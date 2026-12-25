# ModelPulse Catalog

Feed JSON público y actualizado automáticamente con rankings de modelos de IA en tres categorías: **inteligencia**, **gratuitos** y **relación precio/calidad**.

Se genera cada **6 horas** mediante **GitHub Actions** y se publica en **GitHub Pages**, sin servidores propios ni API keys obligatorias.

## Endpoint público

```text
https://luiselei.github.io/modelpulse-catalog/catalog.json
```

## Contenido de `catalog.json`

Cada ejecución produce un archivo JSON con los 3 rankings (hasta 25 modelos por grupo):

| Grupo | Criterio |
| --- | --- |
| `intelligence` | Ordenado por índice de inteligencia (`Artificial Analysis Intelligence Index`, con fallback a `Design Arena ELO` normalizado de 0 a 100). |
| `free` | Modelos con salida de texto y precio `$0` en entrada y salida, ordenados por inteligencia y ventana de contexto. |
| `value` | Modelos de pago con calidad conocida, ordenados por `calidad ÷ (3 × entrada + 1 × salida)` en USD por millón de tokens. |

Además incluye metadatos de actualización (`generatedAt`, `source.modelCount`, `source.providers`, `methodologyText`).

## Fuentes de datos

- **[OpenRouter Models API](https://openrouter.ai/api/v1/models)** *(activa por defecto, sin clave)*: catálogo público, precios, ventanas de contexto y benchmarks embebidos.
- **Groq** *(opcional)*: si el repositorio define el secret `GROQ_API_KEY`, también se incluyen sus modelos gratuitos.

Se excluyen variantes `:batch` y `:tee`, routers automáticos (`~*`), modelos con cobro por solicitud (`pricing.request > 0`) y modelos sin salida de texto.

## Estructura

```text
.
├── .github/workflows/update-catalog.yml   # Pipeline automático (cada 6h) → GitHub Pages
├── scripts/build-catalog.mjs              # Script Node.js sin dependencias externas
└── README.md
```

## Uso local

Requiere Node.js 18+:

```bash
node scripts/build-catalog.mjs
```

Genera `public/catalog.json`.
