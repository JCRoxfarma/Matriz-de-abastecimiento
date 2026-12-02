# Rutina diaria de ABA (aprobada por Johany el 30/11/2026, en prueba)

Hoy hay 4 tareas programadas sueltas. Cada una arranca desde cero y paga
su propio contexto. Consumo real de la última ejecución de cada una
(equivalente a precio de lista; con el plan de Johany no se cobra aparte,
pero es lo que descuenta de su límite):

| Tarea | Cuándo | Última ejecución | Por mes (aprox.) |
|---|---|---|---|
| Seguimiento diario OI | 7:38 a. m. L-V | 3.83 USD (6.5 M tokens, 41 pasos) | 84 USD |
| Ingresos PT (Delphos) | 7:13 p. m. todos los días | 1.18 USD (0.9 M tokens, sin nada nuevo) | 35 USD |
| Resumen de atrasadas | 8:55 a. m. todos los días | 0.41 USD | 12 USD |
| Alerta a almacén | 1:50 p. m. L-V | ~0.50 USD | 11 USD |
| Total | | ~5.9 USD por día | ~142 USD |

El Seguimiento OI es el 60% del consumo: revisa 30 días de correos y la
carpeta de documentos en cada corrida, con el modelo grande.

## Propuesta: 2 rutinas de ABA, solo de lunes a viernes

1. ABA mañana (7:40 a. m. L-V), modelo grande (revisa documentos y montos,
   necesita criterio)
   - Seguimiento de OI, pero mirando solo correos de los últimos 7 días y
     las OI con movimiento (hoy revisa 30 días cada vez).
   - Al final, el resumen de entregas atrasadas va dentro del mismo reporte
     a Johany (deja de ser una tarea aparte y deja de correr fines de semana).

2. ABA ingresos (1:30 p. m. L-V), modelo liviano (leer correos y cargar
   datos es mecánico)
   - Lee una sola vez los correos de Delphos desde la última corrida:
     ingresos de producto terminado (APT), ingresos de material de empaque
     ("SA de ME a CDC N°…") y resultados de Calidad ("SA ME… - PRODUCTO
     APROBADO / RECHAZADO").
   - Los carga en `ingresos_sistema` con las mismas reglas de hoy.
   - Calcula lo que falta llegar con esos ingresos ya sumados y envía la
     alerta a almacén de las 2 p. m. (así la alerta ya no depende de que
     Johany abra la app).
   - El Excel de ingresos se sigue subiendo los jueves para cuadrar
     (anulaciones y números de análisis reutilizados por Calidad).

Estimado: entre la mitad y un tercio del consumo actual, aun sumando la
lectura de ingresos de material de empaque, que hoy no existe.

## Cambios que hacen falta

- App: que el reparto automático al abrirla funcione también para material
  de empaque (hoy solo producto terminado, `sincronizarIngresosPT`).
- Tareas: crear las 2 rutinas nuevas, probarlas primero solo con Johany y
  recién después apagar las 4 actuales.
- Cambiar el modelo de una tarea solo con pedido expreso de Johany.

## Lo aprobado (30/11/2026)

Johany pidió leer los correos de ingreso a las 7 a. m. y a mediodía, y que
ABA le avise por correo lo que aún no llega. Autorizó el modelo liviano
(Sonnet 5.5) para las dos lecturas.

- "ABA ingresos de la mañana" (`trig_01TEHU6zLGjo5EzmKS1hmGFS`, 6:52 a. m.
  L-V): carga ingresos ME ("SA de ME a CDC", solo abre los N° que no existen),
  ingresos y devoluciones PT (APT), resultados de Calidad desde el asunto
  ("SA ME… - PRODUCTO APROBADO/RECHAZADO", los "SA MP" son materia prima y se
  ignoran) y manda a Johany lo de hoy y lo atrasado que aún no llega.
- "ABA ingresos de mediodía" (`trig_015zwXFu3dCQNAwfDpZuee4e`, 1:32 p. m.
  L-V): lo mismo con los correos de la mañana, aviso a Johany de lo de hoy que
  aún no llega y la alerta de almacén. En prueba, la alerta va solo a Johany
  con asunto "PRUEBA"; la tarea anterior "Alerta de ingresos a almacén (ME)"
  sigue enviando a almacén hasta que Johany apruebe.
- Lo que falta llegar se calcula en SQL con el mismo reparto de la app (OC +
  SKU, E01 antes que E02, la última entrega se queda con lo de más,
  rechazados fuera, desmedro como recibido, OI cerradas con 90%): comparado
  el 30/11/2026, coincide con la app en las 1,123 entregas.
- La app reparte al abrirla los ingresos leídos de los correos, también los
  de material de empaque (`sincronizarIngresos` en `importer.js`).
- Al aprobar la prueba: la alerta de mediodía pasa a almacén con su copia
  (rrupay@, gurodriguez@, dmachado@; CC jcueto@, cfalconi@, rramirez@) y se
  apagan "Alerta de ingresos a almacén (ME)", "Resumen diario de entregas" e
  "Ingresos de producto terminado (Delphos)". Las dos últimas las creó
  Johany: solo ella puede apagarlas.

## En marcha (30/11/2026)

- Prueba de la mañana: correcta (0.49 USD por ejecución; marcó 3 aprobados
  de Calidad que el Excel aún no traía).
- Prueba de mediodía: Johany la aprobó. Desde el 01/12/2026 la alerta a
  almacén sale de "ABA ingresos de mediodía y alerta a almacén" con sus
  destinatarios reales, y "Alerta de ingresos a almacén (ME)" quedó apagada.
- 02/12/2026: Calidad escribe los rechazos como "PRODUCTO DESAPROBADO" (no
  "RECHAZADO"), por eso el rechazo de ME0260001371 (ROPSIL, OC 2600003168)
  no se leyó. Se marcó Rechazado a mano y las dos rutinas ahora buscan
  APROBADO, DESAPROBADO y RECHAZADO (DESAPROBADO o RECHAZADO = Rechazado).
