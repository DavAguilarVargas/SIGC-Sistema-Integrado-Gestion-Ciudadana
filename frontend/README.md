# SIGC — Frontend

Aplicación web del Sistema Integrado de Gestión Ciudadana, desarrollada con React y Vite.

## 1. Tecnologías

- React 19.
- Vite 8.
- Axios.
- JavaScript con módulos ES.
- CSS.

## 2. Instalación

Desde la raíz del repositorio:

```powershell
cd frontend
npm ci
```

No es necesario configurar una URL absoluta para la API en el entorno local. El cliente HTTP utiliza `/api` y Vite redirige esas solicitudes al backend.

## 3. Ejecutar en desarrollo

```powershell
npm run dev
```

Vite mostrará la dirección local. Normalmente será:

`http://localhost:5173`

El backend debe estar ejecutándose en otra terminal, normalmente en `http://localhost:3000`.

## 4. Comunicación con el backend

El cliente HTTP compartido está en:

`src/api/http.js`

Configuración actual:

- Base URL relativa: `/api`.
- `withCredentials: true`.
- Tiempo de espera: 10 segundos.
- Encabezado JSON.

Utilizar la instancia compartida `api` para las solicitudes HTTP de los módulos. Evitar crear instancias Axios independientes sin coordinación.

En desarrollo, `vite.config.js` redirige `/api` a `http://localhost:3000`.

En producción, `vercel.mjs` genera una regla de reescritura hacia el origen configurado en `SIGC_BACKEND_URL` dentro del entorno de Vercel.

No poner credenciales, claves privadas ni secretos en variables `VITE_*`.

La variable `VITE_API_URL` que aparece en la plantilla `.env.example` no es utilizada por `src/api/http.js` en la configuración actual.

## 5. Estructura del código

```text
src/
├── api/
│   └── http.js
├── assets/
├── layouts/
│   ├── InstitutionalLayout.jsx
│   └── InstitutionalLayout.css
├── modules/
│   ├── acceso/
│   │   ├── LoginPage.jsx
│   │   └── LoginPage.css
│   └── catalogo/
│       └── CatalogoPage.jsx
├── App.jsx
├── App.css
├── index.css
└── main.jsx
```

La organización puede ampliarse por módulos, manteniendo separados los componentes, estilos y servicios cuando el tamaño de cada funcionalidad lo justifique.

## 6. Reglas de desarrollo

1. Mantener la interfaz desacoplada de la base de datos.
2. Toda comunicación con PostgreSQL se realiza mediante el backend.
3. Centralizar las solicitudes HTTP en `src/api/http.js` o en servicios de módulo que utilicen esa instancia.
4. No duplicar reglas de negocio en React.
5. No considerar la ocultación de un botón como autorización.
6. El backend debe validar sesión, contexto y permiso en cada operación protegida.
7. No almacenar tokens de sesión o contraseñas en `localStorage` ni `sessionStorage`.
8. Las sesiones se gestionan mediante cookies HttpOnly; el frontend no debe intentar leerlas.
9. Mantener accesibles los formularios: etiquetas, estados de carga, errores y mensajes comprensibles.
10. Coordinar cambios en `App.jsx`, layouts, cliente HTTP y estilos globales antes de realizarlos.

## 7. Estado actual del acceso

`modules/acceso/LoginPage.jsx` contiene una pantalla de acceso de demostración.

Actualmente permite introducir un nombre, una contraseña de demostración y seleccionar un perfil visual. La función de ingreso informa los datos al componente principal mediante `onLogin`; no llama a la API real.

`App.jsx` mantiene el usuario en estado local y cambia entre las vistas de catálogo, login y entorno institucional.

Por tanto:

- La API backend de Acceso y Autenticación ya está implementada.
- La pantalla React aún no consume el endpoint de login.
- La pantalla institucional no debe considerarse protegida por el mecanismo de sesión hasta completar la integración.
- No eliminar el aviso de demostración ni presentar el login visual como autenticación real antes de implementar y probar el flujo completo.

La integración deberá utilizar los endpoints existentes:

- `POST /api/acceso/login`
- `GET /api/acceso/sesion`
- `POST /api/acceso/contexto`
- `POST /api/acceso/logout`

El backend debe determinar los contextos y permisos disponibles. El frontend no debe decidir ni enviar un rol como mecanismo de autorización.

## 8. Comandos disponibles

### Desarrollo

```powershell
npm run dev
```

### Revisar estilo y reglas ESLint

```powershell
npm run lint
```

### Compilar para producción

```powershell
npm run build
```

### Previsualizar la compilación

```powershell
npm run preview
```

Antes de solicitar la integración de cambios, ejecutar al menos:

```powershell
npm run lint
npm run build
```

## 9. Trabajo colaborativo

Cada tarea debe desarrollarse en una rama propia creada desde `develop`.

Ejemplo:

```powershell
git switch develop
git pull --ff-only origin develop
git switch -c feature/nombre-de-la-tarea
```

Publicar la rama y crear un Pull Request hacia `develop`.

Consultar el `CONTRIBUTING.md` de la raíz para las reglas generales, responsabilidades y precauciones del equipo.