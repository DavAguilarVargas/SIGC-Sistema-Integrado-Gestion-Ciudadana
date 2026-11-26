BEGIN;

-- ============================================================
-- 1. GARANTIZAR LA PROPIEDAD DE LA ASIGNACION DE ROL
-- ============================================================

ALTER TABLE public.usuario_rol
ADD CONSTRAINT uq_usuario_rol_id_usuario
UNIQUE (id_usuario_rol, id_usuario);


-- ============================================================
-- 2. CREAR TABLA DE SESIONES
-- ============================================================

CREATE TABLE public.sesion_usuario (
    id_sesion SERIAL PRIMARY KEY,

    id_usuario INTEGER NOT NULL,

    id_usuario_rol_activo INTEGER,

    -- SHA-256 hexadecimal del token de sesion.
    -- Nunca se almacena el token original.
    token_hash VARCHAR(64) NOT NULL,

    fecha_creacion TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    fecha_expiracion TIMESTAMPTZ NOT NULL,

    ultima_actividad TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    fecha_revocacion TIMESTAMPTZ,

    CONSTRAINT uq_sesion_token_hash
        UNIQUE (token_hash),

    CONSTRAINT fk_sesion_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES public.usuario(id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    -- Garantiza que el contexto seleccionado
    -- pertenezca al mismo usuario de la sesion.
    CONSTRAINT fk_sesion_usuario_rol
        FOREIGN KEY (id_usuario_rol_activo, id_usuario)
        REFERENCES public.usuario_rol(id_usuario_rol, id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_sesion_token_hash
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),

    CONSTRAINT chk_sesion_fecha_expiracion
        CHECK (fecha_expiracion > fecha_creacion),

    CONSTRAINT chk_sesion_fecha_revocacion
        CHECK (
            fecha_revocacion IS NULL
            OR fecha_revocacion >= fecha_creacion
        )
);


-- ============================================================
-- 3. INDICES PARA CONSULTAR Y ADMINISTRAR SESIONES
-- ============================================================

CREATE INDEX idx_sesion_usuario_activas
ON public.sesion_usuario (id_usuario, fecha_expiracion)
WHERE fecha_revocacion IS NULL;

CREATE INDEX idx_sesion_expiracion
ON public.sesion_usuario (fecha_expiracion)
WHERE fecha_revocacion IS NULL;

CREATE INDEX idx_sesion_usuario_rol
ON public.sesion_usuario (
    id_usuario_rol_activo,
    id_usuario
)
WHERE id_usuario_rol_activo IS NOT NULL;

COMMIT;
