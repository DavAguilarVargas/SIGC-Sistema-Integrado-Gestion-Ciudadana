# SIGC â€” Sistema Integrado de GestiÃ³n Ciudadana

Prototipo acadÃ©mico para centralizar el acceso y seguimiento de trÃ¡mites de instituciones pÃºblicas, manteniendo las competencias y los sistemas internos de cada instituciÃ³n.

## Documento rector

La lÃ­nea base funcional y tÃ©cnica es el **Informe SIGC, versiÃ³n 1.3, de 23 de noviembre de 2026**, disponible en `docs/referencia/Informe_SIGC_v1.3_2026-11-23.pdf`.

Antes de incorporar una funcionalidad, revisar su relaciÃ³n con los RF, RNF, RN, casos de uso, diagramas y modelo de datos de ese documento. Las decisiones de implementaciÃ³n y las discrepancias detectadas se mantienen en `docs/BASELINE_IMPLEMENTACION.md`.

## Arquitectura

- **Frontend:** React + Vite.
- **Backend:** Node.js + Express, API REST.
- **Persistencia:** PostgreSQL administrado mediante Supabase.
- **Documentos:** Supabase Storage privado, detrÃ¡s de la API backend.
- **Despliegue previsto:** Vercel (frontend) y Render (backend).

La estructura funcional se organiza en los cinco mÃ³dulos definidos en el documento: Acceso y AutenticaciÃ³n; TrÃ¡mites y Solicitudes; Pagos; AtenciÃ³n y SupervisiÃ³n Institucional; AdministraciÃ³n y AuditorÃ­a.

## Requisitos locales

- Node.js 26.13.1 (versión estándar adoptada por el equipo para el prototipo).
- npm.
- Acceso a una instancia PostgreSQL/Supabase para las pruebas que consultan la base de datos.

Instalar dependencias en cada aplicaciÃ³n:

```powershell
cd frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

En otra terminal:

```powershell
cd backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Configurar las variables privadas de `backend/.env` antes de iniciar la API. El backend utiliza el certificado `backend/certs/supabase-root.crt` para la conexiÃ³n TLS configurada actualmente.

El frontend espera `VITE_API_URL=http://localhost:3000/api`. No colocar secretos en variables `VITE_*`: Vite las expone al navegador.

## Base de datos

La migraciÃ³n inicial se encuentra en `supabase/migrations/`. Los datos de catÃ¡logo de demostraciÃ³n estÃ¡n en `supabase/seed.sql`. Antes de ejecutar una migraciÃ³n o seed en una base compartida, comprobar el estado del proyecto Supabase y revisar el SQL. No editar una migraciÃ³n que ya fue aplicada: crear una nueva migraciÃ³n incremental.

## Trabajo colaborativo

Consultar `CONTRIBUTING.md` para la estrategia de ramas, commits, asignaciÃ³n de mÃ³dulos y protecciÃ³n de cambios compartidos.

## Estado

El catÃ¡logo pÃºblico dispone de una interfaz y endpoints de consulta. El acceso institucional y su dashboard son actualmente demostrativos; no constituyen autenticaciÃ³n ni autorizaciÃ³n reales. Los demÃ¡s procesos se incorporarÃ¡n por etapas y deberÃ¡n conectarse a la API y a PostgreSQL antes de presentarse como funcionales.
