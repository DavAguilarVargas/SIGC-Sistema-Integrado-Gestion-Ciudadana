-- ============================================================
-- SISTEMA INTEGRADO DE GESTION CIUDADANA (SIGC)
-- Script completo de creación de la base de datos
-- Motor: PostgreSQL 16
-- Modelo: 24 tablas organizadas en seis dominios
--
-- IMPORTANTE:
-- 1. Ejecutar en una base de datos PostgreSQL vacía.
-- 2. Este script implementa las decisiones de diseño acordadas.
-- 3. Los campos agregados o ajustados respecto al MER del PDF
--    se identifican en los comentarios de las tablas.
-- ============================================================


-- ------------------------------------------------------------
-- 1. SEGURIDAD Y ACCESO
-- ------------------------------------------------------------

CREATE TABLE usuario (
    id_usuario       SERIAL PRIMARY KEY,
    nombre_usuario   VARCHAR(60) NOT NULL UNIQUE,
    correo           VARCHAR(120) NOT NULL UNIQUE,
    clave_hash       VARCHAR(255) NOT NULL,
    estado           VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',
    fecha_registro   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_usuario_estado
        CHECK (estado IN ('ACTIVO', 'INACTIVO', 'BLOQUEADO'))
);

CREATE TABLE ciudadano (
    id_ciudadano       SERIAL PRIMARY KEY,
    id_usuario         INTEGER NOT NULL UNIQUE,
    numero_documento   VARCHAR(25) NOT NULL UNIQUE,
    nombres            VARCHAR(100) NOT NULL,
    apellidos          VARCHAR(100) NOT NULL,
    fecha_nacimiento   DATE,

    CONSTRAINT fk_ciudadano_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

CREATE TABLE funcionario (
    id_funcionario      SERIAL PRIMARY KEY,
    id_usuario          INTEGER NOT NULL UNIQUE,
    codigo_funcionario  VARCHAR(30) NOT NULL UNIQUE,
    cargo               VARCHAR(100) NOT NULL,
    estado              VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT fk_funcionario_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_funcionario_estado
        CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);

CREATE TABLE rol (
    id_rol       SERIAL PRIMARY KEY,
    nombre       VARCHAR(60) NOT NULL UNIQUE,
    descripcion  VARCHAR(250)
);

CREATE TABLE permiso (
    id_permiso   SERIAL PRIMARY KEY,
    nombre       VARCHAR(80) NOT NULL UNIQUE,
    descripcion  VARCHAR(250)
);

-- La asignación de roles conserva la clave compuesta del MER.
-- Se agregan alcance, id_institucion e id_unidad para aplicar
-- los permisos dentro del ámbito correspondiente.
CREATE TABLE institucion (
    id_institucion  SERIAL PRIMARY KEY,
    nombre          VARCHAR(150) NOT NULL,
    sigla           VARCHAR(30) NOT NULL UNIQUE,
    descripcion     TEXT,
    estado          VARCHAR(15) NOT NULL DEFAULT 'ACTIVA',

    CONSTRAINT chk_institucion_estado
        CHECK (estado IN ('ACTIVA', 'INACTIVA'))
);

CREATE TABLE unidad_organizativa (
    id_unidad         SERIAL PRIMARY KEY,
    id_institucion    INTEGER NOT NULL,
    id_unidad_padre   INTEGER,
    nombre            VARCHAR(150) NOT NULL,
    nivel             VARCHAR(60),
    descripcion       TEXT,
    estado            VARCHAR(15) NOT NULL DEFAULT 'ACTIVA',

    CONSTRAINT fk_unidad_institucion
        FOREIGN KEY (id_institucion)
        REFERENCES institucion(id_institucion)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT uq_unidad_institucion
        UNIQUE (id_unidad, id_institucion),

    CONSTRAINT fk_unidad_padre
        FOREIGN KEY (id_unidad_padre, id_institucion)
        REFERENCES unidad_organizativa(id_unidad, id_institucion)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_unidad_estado
        CHECK (estado IN ('ACTIVA', 'INACTIVA')),

    CONSTRAINT chk_unidad_padre
        CHECK (id_unidad_padre IS NULL OR id_unidad_padre <> id_unidad)
);

-- La tabla conserva el historial de asignaciones de roles del SIGC.
-- Se permite una sola asignacion ACTIVA por usuario y rol; los cambios
-- de cargo, ambito o designacion cierran la asignacion anterior.
CREATE TABLE usuario_rol (
    id_usuario_rol   SERIAL PRIMARY KEY,
    id_usuario       INTEGER NOT NULL,
    id_rol           INTEGER NOT NULL,
    fecha_asignacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_fin        TIMESTAMP,
    estado           VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',

    -- El alcance distingue permisos globales, institucionales
    -- y de unidad organizativa.
    alcance          VARCHAR(15) NOT NULL DEFAULT 'GLOBAL',
    id_institucion   INTEGER,
    id_unidad        INTEGER,

    CONSTRAINT fk_usuario_rol_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_usuario_rol_rol
        FOREIGN KEY (id_rol)
        REFERENCES rol(id_rol)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_usuario_rol_institucion
        FOREIGN KEY (id_institucion)
        REFERENCES institucion(id_institucion)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_usuario_rol_unidad_institucion
        FOREIGN KEY (id_unidad, id_institucion)
        REFERENCES unidad_organizativa(id_unidad, id_institucion)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_usuario_rol_alcance
        CHECK (
            (alcance = 'GLOBAL'
                AND id_institucion IS NULL
                AND id_unidad IS NULL)
            OR
            (alcance = 'INSTITUCION'
                AND id_institucion IS NOT NULL
                AND id_unidad IS NULL)
            OR
            (alcance = 'UNIDAD'
                AND id_institucion IS NOT NULL
                AND id_unidad IS NOT NULL)
        ),

    CONSTRAINT chk_usuario_rol_estado_fecha
        CHECK (
            (estado = 'ACTIVO' AND fecha_fin IS NULL)
            OR
            (estado = 'INACTIVO' AND fecha_fin IS NOT NULL)
        ),

    CONSTRAINT chk_usuario_rol_fecha_fin
        CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_asignacion)
);

CREATE TABLE rol_permiso (
    id_rol      INTEGER NOT NULL,
    id_permiso  INTEGER NOT NULL,

    CONSTRAINT pk_rol_permiso
        PRIMARY KEY (id_rol, id_permiso),

    CONSTRAINT fk_rol_permiso_rol
        FOREIGN KEY (id_rol)
        REFERENCES rol(id_rol)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_rol_permiso_permiso
        FOREIGN KEY (id_permiso)
        REFERENCES permiso(id_permiso)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 2. ESTRUCTURA INSTITUCIONAL
-- ------------------------------------------------------------

-- La asignacion a una unidad se conserva historicamente.
-- Para esta version se permite una sola unidad activa por funcionario;
-- una rotacion cierra la asignacion anterior e inserta una nueva.
CREATE TABLE funcionario_unidad (
    id_funcionario_unidad SERIAL PRIMARY KEY,
    id_funcionario        INTEGER NOT NULL,
    id_unidad             INTEGER NOT NULL,
    fecha_asignacion      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_fin             TIMESTAMP,
    estado                VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT fk_funcionario_unidad_funcionario
        FOREIGN KEY (id_funcionario)
        REFERENCES funcionario(id_funcionario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_funcionario_unidad_unidad
        FOREIGN KEY (id_unidad)
        REFERENCES unidad_organizativa(id_unidad)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_funcionario_unidad_estado_fecha
        CHECK (
            (estado = 'ACTIVO' AND fecha_fin IS NULL)
            OR
            (estado = 'INACTIVO' AND fecha_fin IS NOT NULL)
        ),

    CONSTRAINT chk_funcionario_unidad_fecha_fin
        CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_asignacion)
);

-- ------------------------------------------------------------
-- 3. CATALOGO DE TRAMITES
-- ------------------------------------------------------------

CREATE TABLE tramite (
    id_tramite        SERIAL PRIMARY KEY,
    id_institucion    INTEGER NOT NULL,
    nombre            VARCHAR(180) NOT NULL,
    descripcion       TEXT,
    costo             NUMERIC(10,2) NOT NULL DEFAULT 0,
    plazo_dias        INTEGER,
    canales_atencion  VARCHAR(250),
    estado            VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',

    -- Campo incorporado para distinguir trámites gratuitos
    -- de aquellos que requieren generar una orden de cobro.
    requiere_pago     BOOLEAN NOT NULL DEFAULT FALSE,

    CONSTRAINT fk_tramite_institucion
        FOREIGN KEY (id_institucion)
        REFERENCES institucion(id_institucion)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_tramite_costo
        CHECK (
            (requiere_pago = FALSE AND costo = 0)
            OR
            (requiere_pago = TRUE AND costo > 0)
        ),

    CONSTRAINT chk_tramite_plazo
        CHECK (plazo_dias IS NULL OR plazo_dias > 0),

    CONSTRAINT chk_tramite_estado
        CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);

CREATE TABLE requisito (
    id_requisito  SERIAL PRIMARY KEY,
    nombre        VARCHAR(150) NOT NULL,
    descripcion   TEXT,
    tipo          VARCHAR(60)
);

CREATE TABLE tramite_requisito (
    id_tramite     INTEGER NOT NULL,
    id_requisito   INTEGER NOT NULL,
    obligatorio    BOOLEAN NOT NULL DEFAULT TRUE,
    observaciones  VARCHAR(250),

    CONSTRAINT pk_tramite_requisito
        PRIMARY KEY (id_tramite, id_requisito),

    CONSTRAINT fk_tramite_requisito_tramite
        FOREIGN KEY (id_tramite)
        REFERENCES tramite(id_tramite)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_tramite_requisito_requisito
        FOREIGN KEY (id_requisito)
        REFERENCES requisito(id_requisito)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

CREATE TABLE mecanismo_autenticacion (
    id_mecanismo  SERIAL PRIMARY KEY,
    nombre        VARCHAR(60) NOT NULL UNIQUE,
    descripcion   VARCHAR(250),
    estado        VARCHAR(15) NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT chk_mecanismo_estado
        CHECK (estado IN ('ACTIVO', 'INACTIVO')),

    CONSTRAINT chk_mecanismo_nombre
        CHECK (nombre IN ('CREDENCIALES_SIGC', 'CIUDADANIA_DIGITAL'))
);

-- Se elimina el atributo "obligatorio" del MER anterior.
-- Cada fila representa un mecanismo permitido para el trámite;
-- varias filas representan mecanismos alternativos.
CREATE TABLE tramite_autenticacion (
    id_tramite         INTEGER NOT NULL,
    id_mecanismo       INTEGER NOT NULL,
    nivel_verificacion VARCHAR(60),

    CONSTRAINT pk_tramite_autenticacion
        PRIMARY KEY (id_tramite, id_mecanismo),

    CONSTRAINT fk_tramite_autenticacion_tramite
        FOREIGN KEY (id_tramite)
        REFERENCES tramite(id_tramite)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_tramite_autenticacion_mecanismo
        FOREIGN KEY (id_mecanismo)
        REFERENCES mecanismo_autenticacion(id_mecanismo)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- ------------------------------------------------------------
-- 4. GESTION DE SOLICITUDES
-- ------------------------------------------------------------

CREATE TABLE solicitud (
    id_solicitud      SERIAL PRIMARY KEY,
    id_ciudadano      INTEGER NOT NULL,
    id_tramite        INTEGER NOT NULL,
    codigo_solicitud  VARCHAR(40) NOT NULL UNIQUE,
    fecha_registro    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_limite      DATE,
    estado_actual     VARCHAR(25) NOT NULL DEFAULT 'REGISTRADA',

    CONSTRAINT fk_solicitud_ciudadano
        FOREIGN KEY (id_ciudadano)
        REFERENCES ciudadano(id_ciudadano)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_solicitud_tramite
        FOREIGN KEY (id_tramite)
        REFERENCES tramite(id_tramite)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_solicitud_estado
        CHECK (estado_actual IN (
            'REGISTRADA',
            'EN_REVISION',
            'OBSERVADA',
            'EN_CORRECCION',
            'APROBADA',
            'PENDIENTE_PAGO',
            'EN_EMISION',
            'RECHAZADA',
            'FINALIZADA',
            'CANCELADA'
        ))
);

CREATE TABLE documento (
    id_documento       SERIAL PRIMARY KEY,
    id_solicitud       INTEGER NOT NULL,
    id_requisito       INTEGER,
    nombre_archivo     VARCHAR(180) NOT NULL,
    ruta_archivo       VARCHAR(500) NOT NULL,
    fecha_presentacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado_revision    VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',

    CONSTRAINT fk_documento_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_documento_requisito
        FOREIGN KEY (id_requisito)
        REFERENCES requisito(id_requisito)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_documento_estado
        CHECK (estado_revision IN (
            'PENDIENTE',
            'VALIDADO',
            'OBSERVADO',
            'RECHAZADO'
        ))
);

CREATE TABLE historial_estado (
    id_historial     SERIAL PRIMARY KEY,
    id_solicitud     INTEGER NOT NULL,
    id_usuario       INTEGER NOT NULL,
    estado_anterior  VARCHAR(25),
    estado_nuevo     VARCHAR(25) NOT NULL,
    observacion      TEXT,
    fecha_operacion  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_historial_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_historial_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_historial_estado_nuevo
        CHECK (estado_nuevo IN (
            'REGISTRADA',
            'EN_REVISION',
            'OBSERVADA',
            'EN_CORRECCION',
            'APROBADA',
            'PENDIENTE_PAGO',
            'EN_EMISION',
            'RECHAZADA',
            'FINALIZADA',
            'CANCELADA'
        ))
);

CREATE TABLE asignacion_solicitud (
    id_asignacion     SERIAL PRIMARY KEY,
    id_solicitud      INTEGER NOT NULL,
    id_funcionario    INTEGER NOT NULL,
    id_supervisor     INTEGER NOT NULL,
    fecha_asignacion  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_fin         TIMESTAMP,
    estado            VARCHAR(15) NOT NULL DEFAULT 'ACTIVA',

    CONSTRAINT fk_asignacion_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_asignacion_funcionario
        FOREIGN KEY (id_funcionario)
        REFERENCES funcionario(id_funcionario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_asignacion_supervisor
        FOREIGN KEY (id_supervisor)
        REFERENCES funcionario(id_funcionario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_asignacion_estado
        CHECK (estado IN ('ACTIVA', 'FINALIZADA', 'REASIGNADA')),

    CONSTRAINT chk_asignacion_fechas
        CHECK (
            (estado = 'ACTIVA' AND fecha_fin IS NULL)
            OR
            (estado <> 'ACTIVA' AND fecha_fin IS NOT NULL)
        )
);

CREATE TABLE control_tramite (
    id_control      SERIAL PRIMARY KEY,
    id_solicitud    INTEGER NOT NULL,
    id_supervisor   INTEGER NOT NULL,
    fecha_control   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tipo_hallazgo   VARCHAR(60) NOT NULL,
    descripcion     TEXT NOT NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'ABIERTO',

    CONSTRAINT fk_control_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_control_supervisor
        FOREIGN KEY (id_supervisor)
        REFERENCES funcionario(id_funcionario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_control_estado
        CHECK (estado IN ('ABIERTO', 'EN_SEGUIMIENTO', 'CERRADO'))
);

-- ------------------------------------------------------------
-- 5. PAGOS Y NOTIFICACIONES
-- ------------------------------------------------------------

CREATE TABLE orden_cobro (
    id_orden       SERIAL PRIMARY KEY,
    id_solicitud   INTEGER NOT NULL,
    numero_orden   VARCHAR(40) NOT NULL UNIQUE,
    importe        NUMERIC(10,2) NOT NULL,
    fecha_emision  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado         VARCHAR(15) NOT NULL DEFAULT 'VIGENTE',

    CONSTRAINT fk_orden_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_orden_importe
        CHECK (importe > 0),

    CONSTRAINT chk_orden_estado
        CHECK (estado IN ('VIGENTE', 'PAGADA', 'VENCIDA', 'CANCELADA'))
);

-- Se conserva el historial de órdenes, permitiendo varias por solicitud,
-- pero como máximo una orden con estado VIGENTE.
CREATE UNIQUE INDEX uq_orden_vigente_solicitud
    ON orden_cobro(id_solicitud)
    WHERE estado = 'VIGENTE';

-- Los campos de pago se amplían para registrar cada intento de forma
-- independiente, sin sobrescribir intentos rechazados o fallidos.
CREATE TABLE pago (
    id_pago             SERIAL PRIMARY KEY,
    id_orden            INTEGER NOT NULL,
    numero_intento      SMALLINT NOT NULL,
    referencia_externa VARCHAR(120),
    importe_intentado   NUMERIC(10,2) NOT NULL,
    fecha_intento       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_respuesta     TIMESTAMP,
    estado_pago         VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE',
    resultado           TEXT,

    CONSTRAINT fk_pago_orden
        FOREIGN KEY (id_orden)
        REFERENCES orden_cobro(id_orden)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT uq_pago_intento
        UNIQUE (id_orden, numero_intento),

    CONSTRAINT chk_pago_numero_intento
        CHECK (numero_intento > 0),

    CONSTRAINT chk_pago_importe
        CHECK (importe_intentado > 0),

    CONSTRAINT chk_pago_estado
        CHECK (estado_pago IN (
            'PENDIENTE',
            'EN_PROCESO',
            'CONFIRMADO',
            'RECHAZADO',
            'FALLIDO',
            'CANCELADO'
        )),

    CONSTRAINT chk_pago_fechas
        CHECK (
            fecha_respuesta IS NULL
            OR fecha_respuesta >= fecha_intento
        )
);

-- Una orden no puede tener más de un intento confirmado.
CREATE UNIQUE INDEX uq_pago_confirmado_orden
    ON pago(id_orden)
    WHERE estado_pago = 'CONFIRMADO';

CREATE TABLE notificacion (
    id_notificacion  SERIAL PRIMARY KEY,
    id_usuario       INTEGER NOT NULL,
    id_solicitud     INTEGER,
    tipo             VARCHAR(60) NOT NULL,
    mensaje          TEXT NOT NULL,
    fecha_generacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado           VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE',

    CONSTRAINT fk_notificacion_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_notificacion_solicitud
        FOREIGN KEY (id_solicitud)
        REFERENCES solicitud(id_solicitud)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_notificacion_estado
        CHECK (estado IN ('PENDIENTE', 'ENVIADA', 'FALLIDA', 'LEIDA'))
);

-- ------------------------------------------------------------
-- 6. AUDITORIA
-- ------------------------------------------------------------

CREATE TABLE auditoria (
    id_auditoria          SERIAL PRIMARY KEY,
    id_usuario            INTEGER NOT NULL,
    fecha_hora            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    operacion             VARCHAR(80) NOT NULL,
    entidad_afectada      VARCHAR(80) NOT NULL,
    id_elemento_afectado  INTEGER,
    detalle               TEXT,

    CONSTRAINT fk_auditoria_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- ------------------------------------------------------------
-- INDICES DE CONSULTA
-- ------------------------------------------------------------

-- Una sola asignacion ACTIVA del mismo rol por usuario.
-- Las asignaciones anteriores se conservan como historial.
CREATE UNIQUE INDEX uq_usuario_rol_activo
    ON usuario_rol(id_usuario, id_rol)
    WHERE estado = 'ACTIVO';

-- Para esta version, un funcionario mantiene una sola unidad activa a la vez.
-- Las rotaciones se registran cerrando la asignacion anterior.
CREATE UNIQUE INDEX uq_funcionario_unidad_activa
    ON funcionario_unidad(id_funcionario)
    WHERE estado = 'ACTIVO';

CREATE INDEX idx_funcionario_unidad_unidad_estado
    ON funcionario_unidad(id_unidad, estado);

CREATE INDEX idx_solicitud_estado
    ON solicitud(estado_actual);

CREATE INDEX idx_solicitud_fecha_limite
    ON solicitud(fecha_limite);

CREATE INDEX idx_solicitud_ciudadano
    ON solicitud(id_ciudadano);

CREATE INDEX idx_solicitud_tramite
    ON solicitud(id_tramite);

CREATE INDEX idx_historial_solicitud_fecha
    ON historial_estado(id_solicitud, fecha_operacion);

CREATE INDEX idx_asignacion_funcionario_estado
    ON asignacion_solicitud(id_funcionario, estado);

CREATE UNIQUE INDEX uq_asignacion_activa_solicitud
    ON asignacion_solicitud(id_solicitud)
    WHERE estado = 'ACTIVA';

CREATE INDEX idx_documento_solicitud
    ON documento(id_solicitud);

CREATE INDEX idx_control_solicitud_fecha
    ON control_tramite(id_solicitud, fecha_control);

CREATE INDEX idx_pago_estado
    ON pago(estado_pago);

CREATE INDEX idx_notificacion_usuario_estado
    ON notificacion(id_usuario, estado);

CREATE INDEX idx_auditoria_usuario_fecha
    ON auditoria(id_usuario, fecha_hora);


-- ============================================================
-- FIN DEL SCRIPT
-- ============================================================

-- NOTAS DE IMPLEMENTACION:
-- A. La validacion de transiciones de estado debe realizarse en la
--    capa de negocio o mediante triggers/procedimientos específicos.
-- B. La pertenencia del funcionario a la institución/unidad de la
--    solicitud debe comprobarse en la lógica de asignación.
-- C. AUDITORIA usa entidad_afectada e id_elemento_afectado como
--    referencia polimórfica; id_elemento_afectado no es una FK única.
-- D. La relación DOCUMENTO-REQUISITO permite id_requisito NULL para
--    documentos complementarios.
-- E. La respuesta de SEGIP, Ciudadanía Digital y la pasarela se
--    procesa mediante adaptadores; no se almacenan credenciales
--    externas en estas tablas.
