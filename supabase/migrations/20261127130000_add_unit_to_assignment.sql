ALTER TABLE public.asignacion_solicitud
ADD COLUMN id_unidad integer;

-- Verificar que cada asignacion tenga exactamente una
-- adscripcion coincidente con su fecha y la institucion del tramite.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.asignacion_solicitud AS a
        INNER JOIN public.solicitud AS s
            ON s.id_solicitud = a.id_solicitud
        INNER JOIN public.tramite AS t
            ON t.id_tramite = s.id_tramite
        CROSS JOIN LATERAL (
            SELECT COUNT(*) AS coincidencias
            FROM public.funcionario_unidad AS fu
            INNER JOIN public.unidad_organizativa AS u
                ON u.id_unidad = fu.id_unidad
            WHERE fu.id_funcionario = a.id_funcionario
              AND a.fecha_asignacion >= fu.fecha_asignacion
              AND (
                  fu.fecha_fin IS NULL
                  OR a.fecha_asignacion <= fu.fecha_fin
              )
              AND u.id_institucion = t.id_institucion
        ) AS validacion
        WHERE validacion.coincidencias <> 1
    ) THEN
        RAISE EXCEPTION
            'Migracion cancelada: cada asignacion debe tener exactamente una adscripcion historica de la institucion correspondiente.';
    END IF;
END;
$$;

-- Registrar la unidad que correspondia al funcionario
-- en el momento exacto de cada asignacion.
UPDATE public.asignacion_solicitud AS a
SET id_unidad = (
    SELECT fu.id_unidad
    FROM public.funcionario_unidad AS fu
    INNER JOIN public.unidad_organizativa AS u
        ON u.id_unidad = fu.id_unidad
    WHERE fu.id_funcionario = a.id_funcionario
      AND a.fecha_asignacion >= fu.fecha_asignacion
      AND (
          fu.fecha_fin IS NULL
          OR a.fecha_asignacion <= fu.fecha_fin
      )
      AND u.id_institucion = t.id_institucion
)
FROM public.solicitud AS s
INNER JOIN public.tramite AS t
    ON t.id_tramite = s.id_tramite
WHERE s.id_solicitud = a.id_solicitud
  AND a.id_unidad IS NULL;

-- Comprobar que ninguna asignacion haya quedado sin unidad.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.asignacion_solicitud
        WHERE id_unidad IS NULL
    ) THEN
        RAISE EXCEPTION
            'Migracion cancelada: existen asignaciones sin unidad identificable.';
    END IF;

    -- Verificar la correspondencia institucional.
    IF EXISTS (
        SELECT 1
        FROM public.asignacion_solicitud AS a
        INNER JOIN public.unidad_organizativa AS u
            ON u.id_unidad = a.id_unidad
        INNER JOIN public.solicitud AS s
            ON s.id_solicitud = a.id_solicitud
        INNER JOIN public.tramite AS t
            ON t.id_tramite = s.id_tramite
        WHERE u.id_institucion <> t.id_institucion
    ) THEN
        RAISE EXCEPTION
            'Migracion cancelada: existen unidades que no corresponden a la institucion del tramite.';
    END IF;

    -- Verificar que la unidad registrada sea la que correspondia
    -- en la fecha de la asignacion.
    IF EXISTS (
        SELECT 1
        FROM public.asignacion_solicitud AS a
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.funcionario_unidad AS fu
            WHERE fu.id_funcionario = a.id_funcionario
              AND fu.id_unidad = a.id_unidad
              AND a.fecha_asignacion >= fu.fecha_asignacion
              AND (
                  fu.fecha_fin IS NULL
                  OR a.fecha_asignacion <= fu.fecha_fin
              )
        )
    ) THEN
        RAISE EXCEPTION
            'Migracion cancelada: la unidad registrada no corresponde a la adscripcion historica del funcionario.';
    END IF;
END;
$$;

-- Toda asignacion debe conservar su unidad responsable.
ALTER TABLE public.asignacion_solicitud
ALTER COLUMN id_unidad SET NOT NULL;

-- Conservar la referencia historica a la unidad.
ALTER TABLE public.asignacion_solicitud
ADD CONSTRAINT fk_asignacion_solicitud_unidad
FOREIGN KEY (id_unidad)
REFERENCES public.unidad_organizativa (id_unidad)
ON UPDATE CASCADE
ON DELETE RESTRICT;

-- Facilitar consultas por unidad y estado.
CREATE INDEX idx_asignacion_unidad_estado
ON public.asignacion_solicitud (id_unidad, estado);

COMMENT ON COLUMN public.asignacion_solicitud.id_unidad IS
'Unidad organizativa responsable al momento de realizar la asignacion. Se conserva como referencia historica, aunque el funcionario cambie posteriormente de adscripcion.';