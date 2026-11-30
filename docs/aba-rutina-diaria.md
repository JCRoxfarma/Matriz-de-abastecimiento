# Propuesta: rutina diaria de ABA (30/11/2026, pendiente de aprobación)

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
