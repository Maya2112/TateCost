# CLAUDE.md — App de Costeo y Cotización para Taquizas

## Qué es este proyecto

App web para administrar un negocio de taquizas/buffet para eventos. La operan 3 socias:
una chef (que cocina y conoce las recetas) y dos socias de marketing/negocio.
Nace de adaptar un sistema de costeo gastronómico en Excel (recetario estándar con
insumos, mermas, sub-recetas y punto de equilibrio) a una herramienta simple y usable
desde el celular.

**Problema que resuelve:** hoy las cotizaciones de eventos se hacen "a ojo". La app debe
responder: *"para un evento de X personas con tal menú, ¿cuánto me cuesta, cuánto cobro
y cuánto gano?"* — con números reales.

**Visión a futuro (NO construir todavía):** el motor de costeo (insumos → recetas →
márgenes) es genérico para cualquier negocio gastronómico. Por eso el modelo de datos
debe mantener el motor separado de la lógica de eventos, pero toda la UI del MVP se
enfoca exclusivamente en catering por evento. No agregar features de restaurante.

## Stack

- **Next.js** (App Router) + **Tailwind CSS**
- **Supabase**: Postgres, Auth y Row Level Security
- Deploy en **Vercel**
- Todo en **español**: UI, nombres de tablas, columnas y comentarios

## Modelo de datos

### Motor de costeo (genérico)

**ingredientes** — catálogo de insumos
- id, codigo, nombre, familia (ej. "Carnes", "Verduras", "Desechables")
- unidad_compra (kg, lt, pza, paquete), precio_compra
- merma_pct (0 a 1) — porcentaje que se pierde al limpiar/procesar
- costo_neto (calculado): `precio_compra / (1 - merma_pct)`
- actualizado_en (los precios cambian seguido; mostrar cuándo se actualizó por última vez)

**recetas** — sub-recetas y platillos
- id, codigo, nombre, tipo: `'sub_receta' | 'platillo'`
  (una sub-receta es una preparación intermedia: salsa verde, arroz, cebolla curada;
  un platillo es lo que ve el cliente: "guisado de tinga", "orden de arroz")
- rendimiento_cantidad, rendimiento_unidad (ej. rinde 40 porciones, o 2 kg)
- costo_por_porcion (calculado)

**receta_ingredientes** — líneas de cada receta
- receta_id, y **una de dos**: ingrediente_id **o** sub_receta_id
  (las recetas pueden usar sub-recetas como ingrediente — esto es clave)
- cantidad_bruta, unidad
- costo_linea (calculado): cantidad × costo neto del insumo o de la sub-receta
- Evitar ciclos: una sub-receta no puede contenerse a sí misma directa o indirectamente

### Capa de eventos (específica del negocio)

**paquetes** — los menús que se venden (ej. "Taquiza Clásica", "Taquiza Premium")
- id, nombre, descripcion
- **paquete_platillos**: paquete_id, receta_id (solo tipo platillo), porciones_por_persona
- costo_por_persona (calculado): suma de platillos × porciones

**eventos** — cotizaciones y eventos confirmados
- id, nombre_cliente, telefono, fecha_evento, num_personas
- paquete_id, ajustes (platillos extra o quitados)
- estado: `'cotizado' | 'confirmado' | 'realizado' | 'cobrado'`
- anticipo_recibido
- **evento_costos_directos**: concepto, monto — costos que no son insumos:
  personal por evento, transporte/gasolina, renta de equipo, desechables extra
- margen_objetivo_pct (default desde configuración)
- Calculados: costo_insumos (costo por persona × personas), costo_total,
  precio_sugerido, precio_final (editable), utilidad, food_cost_pct

**gastos_fijos** — gastos mensuales del negocio (renta de cocina, servicios, sueldos base)
- concepto, monto_mensual

**configuracion**
- margen_objetivo_default, iva_pct, dias_o_eventos_meta

## Fórmulas clave (documentar en el código)

- Costo neto de insumo: `precio_compra / (1 - merma_pct)`
- Costo de receta: `Σ costo_linea`; costo por porción: `costo_receta / rendimiento`
- Costo de evento: `(costo_por_persona × num_personas) + Σ costos_directos`
- Precio sugerido: `costo_total / (1 - margen_objetivo)` — margen sobre precio, no markup
- Food cost del evento: `costo_insumos / precio_final`
- Punto de equilibrio: `gastos_fijos_mensuales / utilidad_promedio_por_evento`
  → "necesitas N eventos al mes para no perder dinero"

## Pantallas del MVP (en orden de construcción)

1. **Setup**: proyecto base, Supabase conectado, auth simple (las 3 socias), layout mobile-first
2. **Insumos**: CRUD del catálogo con búsqueda por nombre/familia; editar precio rápido
3. **Recetas**: crear sub-recetas y platillos, agregar líneas de ingredientes,
   ver costo por porción en vivo mientras se edita
4. **Paquetes**: armar menús con platillos y ver costo por persona
5. **Cotizador** (la pantalla estrella): personas + paquete + costos directos →
   desglose completo, margen y precio sugerido; guardar como evento cotizado
6. **Dashboard**: eventos del mes por estado, utilidad acumulada, punto de equilibrio
   ("llevas 3 de 5 eventos necesarios este mes")

## Convenciones de trabajo

- Mobile-first: la chef lo usará desde el teléfono, en la cocina o con el proveedor
- RLS activado en todas las tablas desde el inicio
- Commits pequeños y frecuentes, uno por feature funcionando
- Sin sobre-ingeniería: nada de multi-tenancy, roles complejos ni módulos de restaurante
  en el MVP — eso llega en la fase de generalización, después de validar con eventos reales
- Los montos en MXN; porcentajes guardados como decimales (0.35 = 35%)
- Antes de escribir código de una fase nueva: proponer un plan corto y esperar aprobación

## Estructura de carpetas

Respetar esta estructura. Crear carpetas solo cuando se necesiten, no todas de golpe.

```
taquizas-app/
├── CLAUDE.md
├── .env.local              # llaves de Supabase (nunca commitear)
├── .env.example            # mismas variables, sin valores
├── package.json
├── next.config.ts
├── public/                 # logo, íconos
├── supabase/
│   └── migrations/         # una migración SQL por cambio de esquema, versionadas
└── src/
    ├── app/                # rutas (App Router) — una carpeta por pantalla
    │   ├── layout.tsx      # layout global: navegación mobile-first
    │   ├── page.tsx        # dashboard
    │   ├── (auth)/
    │   │   └── login/page.tsx
    │   ├── insumos/
    │   │   ├── page.tsx            # listado + búsqueda
    │   │   └── [id]/page.tsx       # editar insumo
    │   ├── recetas/
    │   │   ├── page.tsx
    │   │   └── [id]/page.tsx       # editor de receta con costo en vivo
    │   ├── paquetes/
    │   ├── eventos/
    │   │   ├── page.tsx            # listado por estado
    │   │   ├── nuevo/page.tsx      # el cotizador
    │   │   └── [id]/page.tsx
    │   └── configuracion/page.tsx
    ├── components/
    │   ├── ui/             # piezas genéricas: Boton, Input, Tabla, Tarjeta, Modal
    │   ├── insumos/        # componentes propios de cada feature
    │   ├── recetas/
    │   └── eventos/
    ├── lib/
    │   ├── supabase/
    │   │   ├── client.ts   # cliente para componentes del navegador
    │   │   └── server.ts   # cliente para Server Components / acciones
    │   ├── calculos/       # ⭐ EL MOTOR: solo funciones puras, sin UI ni Supabase
    │   │   ├── costeo.ts       # costo neto, costo de receta, costo por porción
    │   │   ├── cotizacion.ts   # costo de evento, precio sugerido, food cost
    │   │   └── equilibrio.ts   # punto de equilibrio en eventos/mes
    │   └── utils.ts        # formato de moneda MXN, fechas, porcentajes
    ├── types/
    │   ├── database.ts     # tipos generados desde Supabase (no editar a mano)
    │   └── entidades.ts    # tipos propios de la app
    └── hooks/              # hooks reutilizables si hacen falta
```

Reglas sobre la estructura:
- **`lib/calculos/` es sagrado**: todas las fórmulas viven ahí como funciones puras
  (reciben datos, devuelven números, cero dependencias de React o Supabase). Es el
  "motor genérico" que después se reutiliza al generalizar la app, y lo único que
  amerita tests unitarios en el MVP.
- Los componentes no calculan: importan de `lib/calculos/` y solo muestran.
- Todo cambio de esquema pasa por una migración en `supabase/migrations/` — nunca
  cambios manuales al esquema sin su migración correspondiente.
- Nombres de archivos y carpetas en español, en minúsculas y sin acentos.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
