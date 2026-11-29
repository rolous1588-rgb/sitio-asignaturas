-- Reclamos del examen final de Métodos (mn-fin), 29/11/2026, hasta las 23:59 hora de Bolivia.
-- Regla aditiva: permite SOLO insertar filas con actividad 'reclamo' en mn-fin hasta esa hora.
-- No cambia ni quita las reglas existentes (las políticas de INSERT se suman).
-- 23:59 de Bolivia (UTC−4) = 03:59:59 UTC del 30/11.

create policy "estudiantes envian reclamos del final"
on public.respuestas
for insert
with check (
  sesion = 'mn-fin'
  and actividad = 'reclamo'
  and char_length(carnet) between 3 and 20
  and now() <= timestamptz '2026-11-30 03:59:59+00'
);
