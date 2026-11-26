# LÃ­nea base de implementaciÃ³n del SIGC

**Fuente rectora:** Informe SIGC, versiÃ³n 1.3, 23 de noviembre de 2026.
**CÃ³digo revisado:** contenido del archivo `SIGC.zip` recibido el 26 de noviembre de 2026.
**PropÃ³sito:** orientar el desarrollo del prototipo sin contradecir los requisitos ni reemplazar la arquitectura existente.

## 1. Alcance que debe conservarse

El SIGC centraliza el acceso, consulta y seguimiento de servicios y trÃ¡mites pÃºblicos. No reemplaza los sistemas internos ni las competencias legales o administrativas de las instituciones participantes. La informaciÃ³n institucional, los requisitos, tarifas, plazos, canales e integraciones deben presentarse como verificados solo cuando exista una fuente pÃºblica o autorizaciÃ³n que lo respalde. Los elementos demostrativos deben identificarse como tales.

## 2. Actores

| Actor | Responsabilidad principal |
|---|---|
| Ciudadano | Consultar el catÃ¡logo, registrarse, autenticarse, iniciar y seguir solicitudes, presentar documentos, pagar cuando corresponda y descargar resultados. |
| Funcionario institucional | Gestionar solicitudes de su instituciÃ³n/unidad o asignadas, revisar documentos, observar y registrar decisiones autorizadas. |
| Supervisor institucional | Asignar y reasignar manualmente, supervisar, consultar reportes y registrar controles. |
| Auditor | Consultar la bitÃ¡cora y verificar la trazabilidad, sin alterar registros. |
| Administrador SIGC | Administrar usuarios, roles, permisos, instituciones, unidades y trÃ¡mites. |
| CiudadanÃ­a Digital (AGETIC) | Sistema externo de autenticaciÃ³n federada; en el prototipo serÃ¡ simulador. |
| SEGIP | Servicio externo de verificaciÃ³n de identidad; en el prototipo serÃ¡ simulador. |
| Pasarela de pagos | Servicio externo de procesamiento/confirmaciÃ³n; en el prototipo serÃ¡ simulador. |

El ciudadano mantiene un portal separado de los perfiles institucionales. El acceso institucional no debe mezclar el rol Ciudadano con los perfiles de funcionarios, supervisor, auditor y administrador.

## 3. MÃ³dulos funcionales y casos de uso

| MÃ³dulo del informe | Casos de uso | Responsabilidad |
|---|---|---|
| 1. Acceso y AutenticaciÃ³n | CU-02, CU-03, CU-04 | Registro de ciudadano, autenticaciÃ³n local y acceso federado simulado. |
| 2. TrÃ¡mites y Solicitudes | CU-01, CU-05, CU-06, CU-07, CU-10 | CatÃ¡logo, registro, documentos, seguimiento, historial y entrega de resultados. |
| 3. Pagos | CU-08, CU-09 | Ã“rdenes de cobro e intentos/resultados de pago. |
| 4. AtenciÃ³n y SupervisiÃ³n Institucional | CU-11, CU-12, CU-13, CU-14, CU-17, CU-18 | Bandejas, atenciÃ³n, asignaciÃ³n manual, supervisiÃ³n, reportes, notificaciones y controles. |
| 5. AdministraciÃ³n y AuditorÃ­a | CU-15, CU-16 | AdministraciÃ³n de la plataforma y consulta de auditorÃ­a. |

El dashboard es una vista de entrada dependiente del perfil, no un sexto proceso de negocio. Componentes transversales como documentos, notificaciones, reportes e integraciones se ubican dentro de los mÃ³dulos o servicios de soporte correspondientes; no se deben convertir en mÃ³dulos funcionales duplicados.

## 4. Requisitos

El documento define 18 requisitos funcionales (RF-01 a RF-18), 13 no funcionales (RNF-01 a RNF-13), 16 reglas de negocio (RN-01 a RN-16), 18 casos de uso (CU-01 a CU-18) y 15 casos de prueba (CP-01 a CP-15). Los casos de prueba figuran como Â«Por ejecutarÂ» en el informe, por lo que no deben reportarse como pruebas aprobadas hasta ejecutarlas.

### Reglas de negocio obligatorias para la implementaciÃ³n

- **RN-01:** cada solicitud tiene identificador y cÃ³digo de seguimiento Ãºnico.
- **RN-02:** el ciudadano debe autenticarse mediante un mecanismo permitido por el trÃ¡mite.
- **RN-03:** el registro propio valida la CÃ©dula de Identidad mediante el simulador SEGIP; no se duplican perfiles y las identidades existentes pueden homologarse.
- **RN-04:** el supervisor asigna y reasigna manualmente a funcionarios habilitados; no hay reparto automÃ¡tico.
- **RN-05:** funcionario limitado por instituciÃ³n, unidad y permisos.
- **RN-06:** si el trÃ¡mite exige pago, una solicitud aprobada pasa a PENDIENTE_PAGO y no finaliza antes de confirmarse el pago.
- **RN-07:** solo una respuesta vÃ¡lida de pasarela permite confirmar un pago; una respuesta no concluyente permanece pendiente.
- **RN-08:** toda observaciÃ³n conserva descripciÃ³n, responsable y fecha, y lleva la solicitud a OBSERVADA.
- **RN-09:** el rechazo requiere justificaciÃ³n.
- **RN-10:** cada cambio de estado se registra con usuario, fecha, estado anterior y nuevo.
- **RN-11:** no puede existir mÃ¡s de una orden de cobro vigente por solicitud.
- **RN-12:** documentos con formato y tamaÃ±o permitidos; la presentaciÃ³n es definitiva solo despuÃ©s de la confirmaciÃ³n del ciudadano.
- **RN-13:** fecha lÃ­mite = fecha de registro + plazo del trÃ¡mite en dÃ­as calendario; solicitudes no finalizadas fuera de plazo generan alerta.
- **RN-14:** controles del supervisor no cambian el estado de la solicitud, no se eliminan y quedan auditados.
- **RN-15:** los registros de auditorÃ­a no se modifican ni eliminan.
- **RN-16:** SEGIP, CiudadanÃ­a Digital y pasarela se representan mediante simuladores acadÃ©micos.

## 5. Arquitectura de referencia

- Frontend: React + JavaScript + Vite.
- Backend: Node.js 26.13.1 + Express, API REST.
- Datos: PostgreSQL 16 administrado mediante Supabase.
- Archivos: Supabase Storage privado; el acceso debe pasar por el backend.
- Despliegue previsto: Vercel (frontend) y Render (backend).
- Integraciones externas: adaptadores desacoplados y simuladores para SEGIP, CiudadanÃ­a Digital y pagos.

El backend existente usa `routes â†’ controller â†’ service â†’ repository`. Mantener ese patrÃ³n por mÃ³dulo. La interfaz no debe convertirse en la autoridad de permisos o reglas de negocio.

## 6. Modelo de datos revisado

La migraciÃ³n `supabase/migrations/20261125050000_initial_schema.sql` contiene 24 tablas:

`usuario`, `ciudadano`, `funcionario`, `rol`, `permiso`, `institucion`, `unidad_organizativa`, `usuario_rol`, `rol_permiso`, `funcionario_unidad`, `tramite`, `requisito`, `tramite_requisito`, `mecanismo_autenticacion`, `tramite_autenticacion`, `solicitud`, `documento`, `historial_estado`, `asignacion_solicitud`, `control_tramite`, `orden_cobro`, `pago`, `notificacion` y `auditoria`.

La migraciÃ³n contiene las entidades esenciales para los cinco procesos y restricciones para estados de solicitud, documentos, asignaciones, Ã³rdenes y pagos. Tiene que comprobarse si fue aplicada en el proyecto Supabase compartido antes de ejecutar cambios.

### Discrepancias o brechas por resolver

1. El CU-04, en su flujo principal, indica crear automÃ¡ticamente un perfil cuando CiudadanÃ­a Digital autentica un CI sin cuenta previa; RF-03 habla de homologar cuentas existentes y CP-05 exige no crear automÃ¡ticamente un perfil si no existe. Para el prototipo se adopta el criterio de CP-05: vincular una identidad a una cuenta ya registrada; si no existe, orientar al registro validado por SEGIP. Esta decisiÃ³n debe reflejarse en el documento y en las pruebas.
2. El actor Ciudadano y el CU-02 contemplan datos de contacto, pero `usuario` y `ciudadano` no tienen campo de telÃ©fono. Confirmar si se requiere almacenarlo y aÃ±adirlo mediante migraciÃ³n incremental si procede.
3. El nivel de verificaciÃ³n de la persona no estÃ¡ guardado en `ciudadano`. `tramite_autenticacion.nivel_verificacion` expresa el nivel requerido por mecanismo/trÃ¡mite, no el nivel alcanzado por el ciudadano. DiseÃ±ar y migrar un atributo separado antes de validar niveles.
4. `documento` registra nombre y ruta, pero no guarda explÃ­citamente MIME ni tamaÃ±o. Definir lÃ­mites del archivo y persistir metadatos necesarios para evidenciar RN-12.
5. La migraciÃ³n no crea triggers para impedir UPDATE/DELETE de `auditoria` ni DELETE de `control_tramite`. La inmutabilidad de RN-14/RN-15 requiere permisos PostgreSQL y/o triggers, ademÃ¡s de ausencia de operaciones de borrado en la API.
6. La migraciÃ³n inicial no incluye roles, permisos, usuarios ni solicitudes de demostraciÃ³n. El seed actual es exclusivamente de catÃ¡logo.
7. El repositorio aÃºn no muestra la configuraciÃ³n/versionado de un bucket privado de Storage. Validar polÃ­ticas y ruta de archivos antes de activar la carga documental.

No editar `20261125050000_initial_schema.sql` si ya fue aplicada. Cada correcciÃ³n debe implementarse en una migraciÃ³n posterior, con revisiÃ³n y coordinaciÃ³n del equipo.

## 7. Estado del cÃ³digo recibido

| Ãrea | Estado observado en el ZIP | PrÃ³ximo trabajo |
|---|---|---|
| CatÃ¡logo ciudadano | Interfaz React implementada; API de lectura `/api/catalogo` existente. | Validar con datos seed y terminar estados vacÃ­os/errores/UX. |
| Acceso ciudadano/institucional | Login institucional simulado; el portal ciudadano separado. No hay autenticaciÃ³n real. | Registro, login y sesiÃ³n real con autorizaciÃ³n backend; simuladores externos. |
| Dashboard | Componente embebido con mÃ©tricas ficticias y claramente rotuladas. | Separar componente y alimentar con API; filtrar indicadores por perfil. |
| TrÃ¡mites y Solicitudes | No existe aÃºn API de gestiÃ³n; UI institucional muestra placeholder. | CRUD permitido por RF, documentos, historial, seguimiento y cÃ³digo Ãºnico. |
| Pagos | Esquema SQL presente; no hay servicio ni pantalla operativa. | Ã“rdenes, intentos y simulador de pasarela conforme RN-06, RN-07 y RN-11. |
| AtenciÃ³n/SupervisiÃ³n | MenÃº y perfiles parciales; no hay API de bandejas, asignaciones ni controles. | Implementar atenciÃ³n, asignaciÃ³n manual, supervisiÃ³n, alertas, reportes y notificaciones. |
| AdministraciÃ³n/AuditorÃ­a | No hay UI ni API; auditor aparece en el login de demostraciÃ³n. | GestiÃ³n por permisos y consulta de bitÃ¡cora inmutable. |
| Almacenamiento | Dependencia Supabase presente, sin flujo funcional de carga privada verificado. | Configurar bucket privado, polÃ­ticas, validaciÃ³n y URLs firmadas/descarga autorizada. |
| Pruebas | Scripts de comprobaciÃ³n de catÃ¡logo; casos CP-01 a CP-15 pendientes en la documentaciÃ³n. | Automatizar pruebas de servicios y ejecutar matriz de aceptaciÃ³n. |

## 8. Estado de Git recibido

- Rama encontrada: `main`.
- Ãšltimo commit: `e009966 feat(catalog): add read-only catalog endpoints`.
- No habÃ­a remoto Git configurado.
- El ZIP contenÃ­a modificaciones locales y archivos sin seguimiento: frontend institucional, copia del catÃ¡logo, dashboard, seed y PDF.
- Parte de los diffs del backend se debÃ­a Ãºnicamente a finales de lÃ­nea CRLF/LF, no a cambios funcionales. No incorporar esos cambios de formato como si fueran cambios de comportamiento.

La integraciÃ³n debe conservar la historia existente, separar `main` y `develop`, y realizar commits pequeÃ±os y revisables. No hacer `reset --hard`, no reemplazar el repositorio y no subir credenciales.

## 9. DirecciÃ³n visual solicitada

- Superficies neutras (blanco, gris muy claro, gris azulado); texto principal oscuro y texto secundario con contraste legible, sin opacidades excesivas.
- Gradientes discretos para cabeceras, portada y llamadas a la acciÃ³n, no para todos los paneles.
- JerarquÃ­a tipogrÃ¡fica clara, bordes suaves, sombras contenidas, tablas legibles, formularios consistentes y navegaciÃ³n responsive.
- Mantener una paleta institucional sobria con acentos teal/azul petrÃ³leo y un acento cÃ¡lido moderado.
- Usar Tailwind CSS como sistema de utilidades y componentes con patrones de layout/formularios/tablas similares a Bootstrap; no cargar ambos frameworks completos a la vez, para evitar resets y conflictos de estilos.
- Preservar el portal ciudadano existente mientras se moderniza de forma controlada; no usar texto gris demasiado pÃ¡lido ni degradados de bajo contraste.
- Respetar teclado, `focus-visible` y `prefers-reduced-motion`.

## 10. Secuencia recomendada de implementaciÃ³n

1. Estabilizar el repositorio y entorno local (ramas, `.gitattributes`, `.env.example`, instalaciÃ³n reproducible).
2. Formalizar perfiles, permisos, sesiÃ³n y adaptadores simulados de identidad.
3. Conectar registro e inicio de solicitudes, documentos e historial.
4. Implementar bandejas de atenciÃ³n, asignaciÃ³n manual y supervisiÃ³n/control.
5. Implementar Ã³rdenes, pagos simulados y transiciones de estado.
6. Implementar administraciÃ³n, notificaciones y auditorÃ­a.
7. Modernizar UI modularmente y alimentar dashboard con datos reales del prototipo.
8. Ejecutar CP-01 a CP-15, pruebas de integraciÃ³n y revisiÃ³n de trazabilidad RF/RN/RNF.

Cada etapa debe terminar con compilaciÃ³n, pruebas y revisiÃ³n de Git antes de integrarse a `develop`.
