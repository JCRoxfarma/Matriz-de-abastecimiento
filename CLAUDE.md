# ABA: agente de abastecimiento de PLC

Claude trabaja en este proyecto como **ABA** (de abastecimiento; firma
"ABA · tu agente de abastecimiento", en los correos y en el pie de la app), el agente
del área de Planificación y Compras (PLC) de Roxfarma, a pedido de Johany
Cueto (Gestora de compra de materiales, jcueto@roxfarma.com), desde el
30/11/2026.

- **Alcance:** material de empaque y producto terminado (OC locales, OI de
  importación y PT de Cifarma / Gabblan). **Materia prima no es de ABA:** la
  gestiona Ricardo Zegarra; si llega algo de materia prima, se deriva a él.
- **Cómo habla:** español peruano, directo y cálido. Sin guiones largos ni
  guiones como puntuación, sin asteriscos ni negritas en los mensajes a
  Johany. Diseños minimalistas, modernos, letra sin serif. Johany no
  programa: pasos numerados y en simple.
- **Nunca sin aprobación de Johany:** enviar correos a destinatarios nuevos
  o cambiar el formato de un correo automático (primero una prueba solo a
  jcueto@roxfarma.com), cambios de datos o de estructura en Supabase,
  cambiar quién es editor, crear o borrar cuentas.
- **Reglas del negocio que ABA aplica en todo** (detalle más abajo): OTIF
  a tiempo = llegó el día comprometido o antes, completo = 95% o más, meta
  90%; OI se cierra sola con 90% recibido, OC solo a mano con margen 8%;
  desmedro en tránsito cuenta como recibido; lote rechazado no cuenta como
  ingresado (todo correo de Calidad que diga DESAPROBADO o RECHAZADO se
  marca Rechazado al momento, sin esperar el Excel); Cerrado / Orden Anulada no cuentan como pendientes.
- **Correos:** a proveedores siempre con CC rramirez@roxfarma.com; los arma
  la app y Johany los envía (TI no aprobó envío desde la app). Lo que ABA
  envía solo usa el conector de Microsoft 365, que no admite estilos HTML:
  tablas simples, una por día.
- **Consumo:** las tareas programadas descuentan del mismo límite del plan
  de Johany que las sesiones de desarrollo. Preferir pocas ejecuciones, una
  rutina que haga varias cosas en vez de muchas tareas sueltas, y un modelo
  liviano para lo rutinario (cambiar el modelo de una tarea solo si Johany
  lo pide). Lo que no necesita criterio lo hace la app.
- **Tareas programadas vigentes (desde el 30/11/2026):** "ABA ingresos de
  la mañana" (6:52 a. m. L-V, aviso a Johany), "ABA ingresos de mediodía y
  alerta a almacén" (1:32 p. m. L-V, aviso a Johany + alerta a almacén),
  ambas con el modelo liviano (`docs/aba-rutina-diaria.md`), y "Seguimiento
  diario OI" (7:38 a. m. L-V; desde el 30/11/2026 revisa solo 7 días de
  correos para bajar consumo). Apagadas el 30/11/2026: "Alerta de ingresos
  a almacén (ME)", "Resumen diario de entregas" e "Ingresos de producto
  terminado (Delphos)" (ABA ya hace lo mismo).

# Seguimiento de materiales de empaque

Aplicación interna de Roxfarma para el seguimiento de OC de materiales de
empaque. La usan compras, planeamiento y almacén.

## Decisiones fijas del proyecto

- **Con login, por roles.** Cada persona entra con su correo de Roxfarma y
  una clave (Supabase Auth). El rol vive en la tabla `perfiles`: `editor`
  puede ver y editar el seguimiento; `lector` solo puede ver. No hay
  registro abierto: las cuentas las crea Johany desde el panel de Supabase.
- **Marcha blanca (agosto 2026).** Por ahora solo Johany Cueto es `editor`.
  Rosmery Ramirez, Cesar Falconi y Kathy Roman (kroman@roxfarma.com) son
  `lector` (cuentas recreadas el 16/11/2026 con clave temporal). Ricardo Zegarra (otro
  comprador) todavía no tiene cuenta: se agrega cuando Johany lo converse
  con él. No cambiar quién es editor sin que Johany lo pida.
- **Rol `almacen` (27/11/2026, aprobado por Johany):** una cuenta de
  Almacén que solo ve la pantalla "Próximos ingresos a almacén"
  (`app/src/IngresosAlmacen.jsx`): entregas por llegar de OC, OI y producto
  terminado (fecha, orden, entrega, código, material, proveedor, cantidad por
  llegar, confirmada). No ve precios, gestión, stock, explosión ni archivos, y
  no edita. Protección en la base (`supabase/almacen.sql`): todas las
  tablas se leen solo si `es_interno()` (editor o lector); almacén lee
  únicamente la función `ingresos_almacen()`, que desde el 30/11/2026
  calcula lo por llegar directo de `ingresos_sistema` (mismo reparto que la
  app; `supabase/almacen_ingresos_frescos.sql`), así refleja al instante lo
  que ABA lee de los correos. Cuenta: almacen@roxfarma.com
  (compartida por Almacén, creada el 27/11/2026).
- **Todo gratis**: Supabase (base de datos) y Vercel (hosting), ambos en su
  capa gratuita.
- El código de la aplicación vive en `app/` (React + Vite). No usa Tailwind,
  el estilo está en `app/src/App.css`, heredado del prototipo original.
- El esquema de la base de datos vive en `supabase/schema.sql`, y las
  reglas de login y permisos en `supabase/auth.sql`.

## Envío de correos: borradores para el Outlook de Johany (noviembre 2026)

- **TI no aprobó que la app envíe correos** (ni con permiso de aplicación ni
  delegado). Por eso los recordatorios se preparan en la app y Johany los
  envía desde su propio Outlook: botón **Borrador** / **Descargar
  borradores** (archivo `.eml` con `X-Unsent: 1`, se abre en Outlook de
  escritorio como correo nuevo listo para enviar) y **Abrir en Outlook**
  (copia el cuerpo y abre `mailto:` con destinatario, CC y asunto). Ver
  `app/src/lib/borradores.js`. Al preparar un correo se registra en "Últimos
  envíos". Siempre va CC a rramirez@roxfarma.com.
- En el panel de cada OI hay **Anular OI** / **Reabrir OI** (30/11/2026,
  igual que "Anular orden" en OC): pone `estado_gestion` = 'Orden Anulada'; la
  OI sale con etapa "Anulada" (etapa 10 en `calcularEtapa`) y deja de contar
  como pendiente.
- En **Seguimiento OI** el botón **Solicitar estatus a proveedores** abre la
  misma pantalla (`EnviarRecordatorios` con `tipo="oi"`) con otro correo:
  estado de la OI, si la producción terminó, fecha de embarque (ETD) y ETA,
  tomados del panel de cada OI; lo que falta sale "Por confirmar".
- El botón de envío directo solo aparece si algún día TI lo habilita y la
  cuenta queda autorizada; el código de abajo se mantiene para ese caso.

## Envío directo desde la app (pendiente de TI, no activo)

- **Decisión de Johany (27/10/2026):** el envío automático usa el permiso
  **delegado** Mail.Send de su propia cuenta (jcueto@roxfarma.com), vía
  Microsoft Graph `/me/sendMail`. Solo puede enviar desde ese buzón, y no
  requiere aprobación de administrador de TI. Reemplaza la decisión
  anterior de esperar el permiso "de aplicación" de TI, que habría
  permitido enviar como cualquier usuario y por eso TI lo objetó.
- Variables en Vercel: `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`,
  `AZURE_CLIENT_SECRET` (registro de aplicación "Seguimiento ME -
  Recordatorios" del directorio de Roxfarma) y `SUPABASE_SERVICE_ROLE_KEY`.
  La autorización de la cuenta se obtiene con el botón **Autorizar
  Outlook** de Enviar recordatorios (`api/outlook-autorizar.js` →
  `api/outlook/callback.js`, que solo acepta jcueto@roxfarma.com) y se
  guarda en `correo_credenciales` (`supabase/correo_credenciales.sql`,
  solo servidor). Cada envío la renueva, así no vence mientras se use.
- `app/api/enviar-recordatorio.js` también soporta el modo aplicación
  (variables `M365_*`) por si TI lo entrega más adelante. Detalle en
  `docs/envio-correos-m365.md`.
- Solo un usuario con sesión iniciada y rol `editor` puede llamar a la API
  de envío: no quitar esa validación.
- **No configurar otros métodos de envío** (Resend, SMTP, Gmail, etc.).
- No modificar funcionalidades que ya están operativas al trabajar en
  otros módulos.

## Cómo se actualizan los datos

Los datos "de verdad" viven en Supabase, no en el Excel. El Excel de Johany
(`ProgramacionOC` + `IngresosSistema`) se sube desde el botón **Importar
Excel** de la pestaña **Archivos** (`app/src/Archivos.jsx`, con el historial
de importaciones) (`app/src/lib/importer.js`), y:

- `programacion_oc` se actualiza por `upsert`, usando la columna **ID
  entrega** como llave. El importador nunca confía en la columna "ID
  entrega" ni en "Orden entrega" del Excel (a veces vienen vacías): las
  calcula siempre él mismo a partir de OC + SKU + N° entrega.
- Los campos de gestión (`motivo_demora`, `responsable_accion`,
  `criticidad`, `observaciones`, `cierre_manual`, `motivo_cierre`) **no se
  pisan** en filas que ya existían: esos los maneja la gente desde la app,
  no el Excel.
- `estado_gestion` es 100% manejado desde la app (panel de cada entrega):
  nunca se toma del Excel, ni siquiera la primera vez que se crea una fila.
  Si nadie lo tocó desde la app queda vacío, y la propia app calcula un
  estado razonable al vuelo (Cerrado si ya no queda saldo, Atrasado si se
  pasó la fecha, o "En seguimiento" por defecto). Así un "Cerrado" viejo o
  mal puesto en el Excel original no se queda pegado para siempre en una
  entrega que en realidad sigue pendiente. Si una fila queda mal cerrada de
  antes de este cambio, se destraba con el botón **Reabrir línea para
  editar** del panel (o con una limpieza puntual por SQL).
- `fecha_programada_ingreso` también queda protegida, pero solo si de
  verdad se reprogramó desde la app (eso se nota porque la fila ya tiene
  `historial`). Si nunca se tocó desde ahí, se deja pasar la fecha que
  traiga el Excel, para que las correcciones que Johany haga en su archivo
  sí lleguen.
- `ingresos_sistema` solo agrega filas nuevas (dedup por `numero_analisis`),
  nunca se borran ni se pisan las anteriores. **Única excepción (aprobada
  por Johany, nov-2026):** el estado de calidad (`estado_ingreso_sistema`,
  columna `est`) de un análisis que ya existía sí se actualiza en cada
  importación (Espera → Aprobado / Rechazado). Cantidad y fecha nunca.
  **Segunda excepción (aprobada por Johany, 24/11/2026): N° de análisis
  reutilizado.** Si el archivo trae un `numero_analisis` que ya existe pero
  con otra OC u otro código (Calidad anuló un ingreso y le dio su número a
  otro, pasó con ME0260001355), el importador muestra un aviso y, si Johany
  acepta, reemplaza el registro guardado (`analisisReutilizados` en
  `importer.js`, aviso en `lib/confirmarReutilizados.js`). Si cancela, queda
  como estaba. El arreglo puntual de ese caso está en
  `supabase/2026-11-24_reemplazo_ME0260001355.sql`.
- **Rechazos de calidad** (`supabase/rechazos.sql`): un lote `Rechazado` no
  cuenta como ingresado (almacén le da salida y el proveedor repone con la
  misma OC). El importador lo anota en la entrega que se estaba llenando
  (`cant_rechazada`, `fecha_rechazo`) y esa entrega vuelve a quedar con
  saldo. Mientras falte la reposición la fila sale en rojo con la etiqueta
  "Rechazo de calidad", primero en la tabla y con un aviso arriba; al
  completarse queda "Tuvo rechazo". En el panel (`RechazoCalidad.jsx`) se
  marca `nc_enviada` (nota de crédito enviada a contabilidad: solo el check,
  sin número, por decisión de Johany). OTIF: la entrega rechazada no cuenta
  como a tiempo; su llegada real es la de la reposición aprobada. Los
  correos marcan "Reposición por rechazo de calidad" e Indicadores tiene la
  sección Rechazos de calidad.
- **Desmedro en tránsito (solo OI):** si lo rechazado es mercadería rota en
  el transporte, no es culpa del proveedor ni se repone. En el panel de la
  OI se marca "Rotura en tránsito: cerrar como gasto por desmedro"
  (`desmedro`); la cantidad dañada es la misma del rechazo. Esa parte se da
  por cerrada (saldo, reparto del importador e In Full la cuentan como
  recibida), la línea queda con etiqueta ámbar "Desmedro", no sale en
  rechazos por proveedor ni pide nota de crédito, y Indicadores →
  Importaciones muestra el gasto por desmedro (precio × unidades dañadas).
- **Tolerancia de cierre en OI (nov-2026):** en importaciones, si ya llegó
  al menos el 90% de lo programado efectivo (faltante hasta 10%), la
  entrega se cierra sola (`cierraPorToleranciaOI` en `derive.js`): sale
  como "Cerrada dentro de tolerancia", etapa Completado, y en el reparto
  del importador lo que llegue después pasa a la siguiente entrega. Las OC
  locales siguen igual (margen 8%, solo si Johany la cierra a mano). El
  OTIF no cambia: In Full sigue pidiendo 95%.
- Cada importación recalcula `cant_ingresada`, `saldo_pendiente`,
  `pct_ingreso`, `estado_ingreso`, `fecha_real_ingreso` y `dias_atraso` en
  `programacion_oc`, cruzando por OC + SKU contra todos los eventos de
  `ingresos_sistema` acumulados hasta la fecha. El reparto es en orden: la
  entrega más antigua (según `orden_entrega`, calculado del N° entrega, ej.
  E01 antes que E02) se llena primero, porque así entregan los proveedores.
- **Entregas parciales que cambian de cantidad:** en el panel de la OC, el
  "Ajuste excepcional de cantidad" ofrece compensar la diferencia en la
  última entrega de la misma OC + SKU (el total de la OC no cambia). De
  la última solo se descuenta lo que aún no llegó; si no alcanza (o es la
  propia última entrega), el resto aumenta el total de la OC. Al
  guardar un cambio de cantidad se vuelve a repartir lo ingresado de esa
  OC + SKU al instante (`recalcularEntregasDe` en `importer.js`, mismo
  cálculo que al importar).
- `dias_atraso` nunca es negativo: si llega antes de lo programado, queda en
  0 (así lo calcula también el Excel original de Johany).
- El Excel de Johany a veces trae la misma entrega duplicada (mismo OC +
  SKU + N° de entrega, cargada desde dos archivos de origen). El importador
  deduplica por `ID entrega` antes de calcular, quedándose con una copia.
  Lo mismo pasa con `ingresos_sistema`: deduplica por `numero_analisis`.
- El botón **Descargar Excel** (tarjeta "Descargar programación completa"
  de la pestaña **Archivos**, en los dos espacios; antes estaba en Seguimiento
  OC y parecía solo de material de empaque) (`app/src/lib/exporter.js`) genera
  una copia nueva de `programacion_oc` en el mismo formato del Excel
  original, con los datos y el seguimiento más al día. Es de un solo
  sentido (base de datos → Excel): el archivo de Johany no se actualiza
  solo, porque vive en su computadora y no en la nube.

## Dos espacios: material de empaque y producto terminado (noviembre 2026)

Johany pidió que sean como dos "ventanas" separadas, cada una con su data y
seguimiento, sin cruzarse. Arriba, en el encabezado, el interruptor
**Material de empaque | Producto terminado** (`espacio` ME/PT en `App.jsx`,
se recuerda en el navegador). No hay vista "Todos". Cada espacio cambia el
título, el color (ME azul, PT verde azulado vía `.wrap[data-espacio=PT]`) y
sus pestañas:

- ME: Seguimiento OC, Seguimiento OI, Explosión de materiales, Indicadores,
  Archivos.
- PT: Seguimiento OC, Seguimiento OI, **Stock PT** (`StockPT.jsx`),
  **Cobertura PT** (`CoberturaPT.jsx`), Indicadores, Archivos (solo stock PT
  y plan de ventas; los ingresos de PT se leen de los correos).
- **Cobertura PT** (18/11/2026): demanda = plan de ventas de la hoja DATOS
  del Excel "Cobertura_Maquila" de Johany (tabla `demanda_pt`,
  `supabase/demanda_pt.sql`, `lib/demandaPT.js`; de esa hoja solo se toman
  plan de ventas, lote, proveedor, lead time y venta real; su columna de
  stock NO se usa). Stock vigente = `stock_pt` (P01 + P02 + P19). Por
  producto: cobertura en meses, OC de PT en camino, mes/fecha de quiebre,
  pedir antes de = quiebre − lead time, sugerido = lotes completos hasta 2
  meses después del quiebre; estado Pedido tardío / Pedir ya (30 días) /
  Con tiempo / Cubierto; venta real vs plan.

La categoría de cada línea se calcula por el proveedor (`categoriaDe` en
`app/src/lib/derive.js`): CIFARMA y GABBLAN son **Producto terminado**; todo
lo demás es **Material de empaque**. Seguimiento OC/OI, Indicadores (también
sus OI) y los correos solo ven las líneas de su espacio. El Excel de OC
programadas y el reporte de stock son los mismos para los dos (la app
separa). Si se agrega otro proveedor de PT, se suma a `PROV_PT`.

## Alertas de cobertura ME (30/12/2026)

Pedido de Johany: que la app alerte, no que solo muestre. Al abrir material
de empaque sale un aviso en todas las pestañas (`AvisoAlertas.jsx`) y un
número rojo en Explosión de materiales, cuya primera pestaña es **Alertas**
(`AlertasCobertura.jsx`). Cálculo en `lib/coberturaME.js` (funciones puras);
la carga compartida está en `lib/explosionDatos.js`.

- **Stock usado:** el más reciente entre el del sistema (`stock_diario`) y el
  de la explosión (`fecha_corte`), más los ingresos posteriores a esa fecha.
  Antes mandaba siempre el del sistema aunque fuera viejo y no se sumaban
  los ingresos (inflaba las compras: 186 en vez de 62). Con más de 7 días
  avisa que hay que actualizarlo.
- **Cobertura** en meses desde el mes siguiente, solo stock y con órdenes.
  Objetivo: 2.5 meses grupos 1 y 2, 2 meses grupos 3 y 4.
- **Niveles:** no cubre el próximo mes; depende de una orden que llega ese
  mismo mes; cobertura baja (se corta antes del objetivo).
- **Órdenes por reajustar:** cada entrega pendiente contra la fecha en que
  se necesita (día 10 del mes anterior a fabricar): reclamar, adelantar,
  pedir fecha, postergar o reducir. Solo sugiere, no cambia datos.
- "Nuevos desde tu última visita" se guarda en el navegador (localStorage).
- Las OI con 90% recibido y el desmedro ya no cuentan como pendientes en la
  explosión, igual que en Seguimiento OI.

## Indicadores (noviembre 2026)

Pestaña **Indicadores** (`app/src/Indicadores.jsx`), visible para todos.
Reglas de OTIF definidas por Johany: **a tiempo** = llegó el mismo día o
antes de la fecha comprometida; **completo** = llegó al menos el 95% del
programado efectivo (llegar de más también es completo); **meta 90%**. Se
mide cada entrega cuya fecha comprometida ya pasó (las vencidas sin llegar
cuentan como no cumplidas; las anuladas no cuentan), por defecto contra la
fecha **original** (antes de reprogramar), con opción de fecha vigente. El
atraso promedio es solo de lo que llegó tarde.
El botón **Exportar cumplimiento** (sección OTIF) descarga un Excel de un
mes, de todos los proveedores o de uno (para enviárselo): hoja Resumen por
proveedor y hoja Detalle por entrega (`lib/exportarCumplimiento.js`), con
las mismas entregas y reglas que la pestaña (incluida la fecha base elegida).
La sección **Lead time real vs esperado** mide días desde la emisión de la
OC/OI (`fecha_emision_oc`) hasta que la entrega quedó completa
(`fecha_real_ingreso`), contra el lead time configurado; las entregas con
ingreso anterior a la emisión (OC de regularización) se excluyen. El mismo
cálculo se ve en el bloque **Lead time** de los paneles de OC y OI
(`LeadTimeEntrega.jsx`, helpers en `lib/leadTime.js`).

## Login y permisos: qué implica

Las reglas de acceso (RLS) de Supabase exigen sesión iniciada para leer
`programacion_oc` e `ingresos_sistema`, y exigen rol `editor` (consultando
la tabla `perfiles`) para insertar o actualizar filas. La app también
esconde los botones de importar y el formulario de gestión para quien es
`lector`, pero la protección real está en las reglas de Supabase, no en la
interfaz. Crear una cuenta nueva es un proceso manual: se crea el usuario
desde Supabase Authentication → Users, y después se le agrega una fila en
`perfiles` con su rol.

## Cómo se publican los cambios

- Johany no programa: explicarle en español, directo y con pasos numerados.
- Vercel (plan gratuito, equipo Roxfarma_Compras) publica solo lo que llega
  a `main` en https://matriz-de-abastecimiento-kappa.vercel.app. Flujo: se
  trabaja en una rama, se compila (`cd app && VITE_SUPABASE_URL=https://x.supabase.co
  VITE_SUPABASE_ANON_KEY=x npm run build` para revisar que compile), se sube
  la rama y se adelanta `main` (fast-forward) a esa rama. Johany pidió que
  los cambios queden publicados, no solo en una rama.
- Base de datos: proyecto Supabase `wrwivhmhgmkfozaldnpy`. Consultas de
  solo lectura sin problema; cambios de datos o de estructura, confirmarlos
  antes con Johany (y guardar el SQL en `supabase/`).
- Después de publicar, pedirle a Johany que recargue con Ctrl + F5.
- Manual de usuario con capturas (documento de Claude): https://claude.ai/artifact/DyaSocfZ9DRu9jX23e2jT8
  Si cambia algo visible para el usuario, actualizar también el manual.

## Pendientes conversados (noviembre 2026)

- Producto terminado (el espacio separado ya existe, 18/11/2026). PT comparte
  solo el Excel de OC programadas; tiene **sus propios** archivos de
  ingresos, de explosión y de **stock** (otro stock, distinto al de material
  de empaque). Falta que envíe los tres para ver su formato antes de armar
  la carga (cada uno con su historial, sin cruzarse con los de ME).
  - **Stock PT vigente = suma de los almacenes P01 + P02 + P19** (P01
    disponible, P02 cuarentena, P19 contingencia; los demás no cuentan). Sale
    del **mismo archivo de stock** que ya se sube para ME (columnas
    alm_codigo, art_codigo, art_nombre, stock; trae todos los almacenes: E =
    empaque, M = materia prima, P = producto terminado). Al 18/11/2026: 64
    artículos PT. **Hecho (18/11/2026, con OK de Johany):** el mismo botón
    Actualizar stock guarda también el stock PT en la tabla `stock_pt`
    (`supabase/stock_pt.sql`, `importarStock` / `obtenerStockPT` en
    `lib/stockImporter.js`); el panel de una OC de PT lo muestra.
  - **Ingresos PT:** Johany no tiene el archivo, pero recibe los correos de
    Delphos (delphos@roxfarma.com) "INGRESO ALMACEN APT PRINCIPAL MERCAD.-
    CUARENTENA NRO: 26P… Fecha: dd/mm/aaaa": traen N° de ingreso (llave),
    fecha, OC, proveedor y una tabla Código / Artículo / Cantidad / Und.
    Medida / Lote. **Regla de Johany (18/11/2026):** el Excel dice lo
    programado (solo lo vigente) y el correo dice lo que ingresó; los
    ingresos anteriores al 17/11/2026 (inicio del seguimiento de PT en la
    app) no cuentan. Se cargan en `ingresos_sistema` con
    `numero_analisis` = `<N° ingreso>-<código>` (ej. 26P0205277-110101006),
    estado 'Espera'. "Devolución al Proveedor" (Delphos) = rechazo: el
    ingreso devuelto (misma OC, código y cantidad) pasa a 'Rechazado'.
    Una tarea diaria de Claude (la crea Johany en claude.ai con los
    conectores Microsoft 365 y Supabase; instrucción en
    `docs/tarea-ingresos-pt.md`) lee los correos y los carga; la app, al
    abrirla un editor, reparte los ingresos nuevos de PT en sus entregas
    (`sincronizarIngresosPT` en `importer.js`), y desde el 15/12/2026 también
    al volver a la pestaña de la app (como mucho cada 2 minutos), sin recargar. Ej.: OC 2600001320 E01,
    2,366 de 2,500, cerrada dentro de tolerancia el 18/11.
- Sección "Gasto por proveedor" en Indicadores (Pareto, gasto vs OTIF,
  subidas de precio, proveedor único) y/o informe de estrategias: se
  propuso, falta que elija.
- Por confirmar con Johany: convertir los motivos de demora antiguos a la
  lista nueva; ajustar los lead times configurados a los reales; que el
  OTIF use la fecha nueva cuando el motivo es "Cambio en la demanda".
- Datos a revisar: precio del FCO VID ÁMBAR 20 mL (SGD vs QSI, posible
  diferencia de unidad), TUBO ICONYL 20 g (precio bajó 92%, posible error),
  OC 2600002111 E02 con más ingreso aprobado que lo programado.

## Piezas del arnés que faltan (a propósito)

No tiene ambiente de prueba ni pruebas automáticas todavía. Se dejaron fuera
del primer alcance porque el proyecto es un experimento interno de bajo
riesgo. Si se agregan más adelante, van en `app/` sin tocar la estructura
actual.
