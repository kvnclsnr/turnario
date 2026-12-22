# Turnario

Calendario de turnos de trabajo para el teléfono. Dices una vez cómo se repiten tus turnos y la aplicación calcula qué te toca cada día. Funciona sin cuentas, sin internet y con todos los datos guardados en el dispositivo.

## Requisitos

- Node.js 22.12 o superior
- pnpm 10 o superior
- Para las pruebas de recorrido: `pnpm exec playwright install chromium`

## Uso en desarrollo

```sh
pnpm install
pnpm dev          # servidor de desarrollo, sin service worker
pnpm build        # revisa tipos y genera dist/
pnpm preview      # sirve dist/, aquí sí hay service worker
```

### Probar en un teléfono

**Diseño y funciones, por la red local.** Ejecuta `pnpm dev --host` y abre en el teléfono la dirección `http://192.168...` que aparece. Todo funciona, menos la instalación y el uso sin conexión: por HTTP el navegador no permite service workers. Los datos que crees ahí pertenecen a esa dirección.

**Instalación y uso sin conexión, en condiciones reales.** Hace falta HTTPS o `localhost`:

- Con cable: activa la depuración USB, ejecuta `pnpm build && pnpm preview` y luego `adb reverse tcp:4173 tcp:4173`. En el teléfono abre `http://localhost:4173`.
- O despliega en Cloudflare y abre la dirección HTTPS.

Abre la aplicación una vez con internet, espera unos segundos, activa el modo avión y vuelve a abrirla.

### Datos de ejemplo

Solo en desarrollo, abre `/?demo=1` para ver la aplicación con datos de ejemplo y `/?demo=0` para volver a los tuyos. Vale para esa pestaña. Usa una base de datos aparte, `turnario-demo`, así que nunca toca la real. Ese código no se incluye en `dist/`.

## Pruebas

```sh
pnpm typecheck
pnpm lint
pnpm test         # motor, datos, contraste de colores e interfaz (Vitest)
pnpm build && pnpm test:e2e   # recorridos completos sobre dist/ (Playwright)
```

`tests/e2e/visual.spec.ts` guarda capturas en `test-results/screens/` para revisarlas a ojo. No las compara. `tests/e2e/refine.spec.ts` cubre la selección de días, el anillo, los selectores propios, el aspecto de las vacaciones y el espacio de la barra inferior. `tests/e2e/review.spec.ts` cubre los límites del calendario, el dispositivo sin espacio, el foco dentro de los paneles y el contraste alto. `tests/e2e/interaction.spec.ts` cubre la acción Atrás, la barra de vacaciones, las transiciones de altura y los adicionales repetidos. `tests/e2e/vacations.spec.ts` cubre la elección de vacaciones de principio a fin y los días sin turno. `tests/e2e/details.spec.ts` cubre los puntos de inicio y fin de rotación, los días sin turno y los horarios nocturnos. `tests/e2e/navigation.spec.ts` cubre la barra inferior y el cambio de sección. `tests/e2e/settings.spec.ts` cubre los textos y el orden de Ajustes. `tests/e2e/heights.spec.ts` cubre el reparto de la altura en los días y la cabecera. `tests/e2e/today.spec.ts` cubre el turno destacado de hoy y cómo se elige otro. `tests/e2e/segments.spec.ts` comprueba los controles segmentados y el tema Auto. `tests/e2e/phone.spec.ts` repite los recorridos principales por HTTP sin contexto seguro, como un teléfono en la red local, contra el servidor de desarrollo y contra `dist/`. Cada prueba usa un navegador aislado y nunca toca datos reales. `tests/e2e/motion.spec.ts` mide cuadro a cuadro que los colores cambien a la vez y prueba a interrumpir las transiciones. `tests/e2e/forms.spec.ts` comprueba que los formularios cambien sin saltos. `tests/e2e/rules.spec.ts` cubre los adicionales repetidos y los turnos manuales iguales a la rotación. `tests/e2e/audit.spec.ts` mide el paso rápido entre meses, los calendarios de los campos de fecha y lo que abre y cierra su espacio.

## Despliegue en Cloudflare

El resultado es un sitio estático en `dist/`. `wrangler.jsonc` ya está configurado como SPA y `public/_headers` define la caché y la política de seguridad.

```sh
pnpm build
pnpm dlx wrangler deploy
```

En otro servidor estático, haz que las rutas desconocidas devuelvan `index.html` y que `sw.js` no se guarde en caché.

**Elige el dominio definitivo antes de usarla en serio.** Los datos pertenecen al dominio: si cambia, hay que exportar una copia en el anterior y restaurarla en el nuevo.

## Instalar en Android

1. Abre la dirección en Chrome.
2. Ve a **Ajustes** y toca **Instalar Turnario**. Si no aparece, usa el menú de Chrome y **Instalar aplicación**.
3. Abre la aplicación una vez con internet. Desde ese momento funciona sin conexión.

En iPhone: Safari, compartir, **Agregar a inicio**.

## Funcionamiento sin conexión

El service worker guarda toda la aplicación en la primera visita, incluidas las fuentes y los iconos. No se usa ningún recurso externo.

Cuando hay una versión nueva aparece un aviso. No se aplica hasta que la persona toca **Actualizar**, y el aviso espera si hay un formulario abierto o unas vacaciones a medio elegir.

## Arquitectura

```
src/
  domain/      Reglas y motor de cálculo. TypeScript puro, sin React ni base de datos
  data/        Dexie, migraciones, repositorio, validación con Zod y copias
  state/       Reflejo de los datos para la interfaz, estado de pantalla y avisos
  lib/         Formato de fechas, tema, archivos e iconos
  components/  Piezas reutilizables: panel, botones, campos
  features/    Una carpeta por sección
  app/         Navegación, rutas y estructura
  styles/      Tokens de diseño y paleta de turnos
```

- Los componentes nunca consultan IndexedDB. Leen de `state/dataStore.ts`, que hace una sola consulta para todo, y escriben a través de `data/repository.ts`.
- Cada cambio se guarda en una transacción y vuelve a comprobar las reglas con lo que hay guardado en ese momento. El mensaje de éxito aparece después de guardar.
- `lib/history.ts` es lo único que toca el historial del navegador. Cada cosa temporal tiene una entrada propia, que se retira cuando termina por otro medio.
- Cada color de turno tiene un solo par por tema, con texto blanco o negro según cuál contraste más. La celda, la zona superior y el detalle del día usan ese mismo par.
- La interfaz usa seis colores base, definidos para cada tema en `styles/tokens.css`: `background`, `surface`, `accent`, `line`, `ink` y `muted`. `danger` es el único añadido, para errores y acciones destructivas. Los tonos suaves son esos mismos con opacidad (`bg-accent/12`, `bg-muted/12`), nunca un color nuevo. Lo que flota sobre el contenido los mezcla con `surface` para no dejar ver lo de atrás.
- Los colores de turnos y vacaciones están en `styles/shift-palette.css`. Una prueba comprueba el contraste de todo en ambos temas.
- Cada color se escribe una sola vez, como mezcla de su valor claro y su valor oscuro según `--dark`. Al cambiar de tema solo se anima ese valor, así que todos los colores empiezan y terminan a la vez. Mientras dura, `data-theme-changing` detiene las transiciones de color propias de cada elemento.
- Las duraciones y curvas están en `styles/tokens.css`, y `lib/motion.ts` repite las que usa el código. Una prueba comprueba que coincidan. El paso entre secciones está en `lib/pageTransition.ts`.
- Lo que aparece o desaparece dentro de una pantalla va en `components/Reveal.tsx`: abre y cierra su espacio en el sitio, y ese borde lo descubre o lo cubre, sin desvanecer. `Swap` cambia un contenido por otro, con dirección si recibe `order`. `Slides` desplaza contenidos vecinos como una sola pieza, sin desvanecer (categorías de iconos, horario). `SlidingPages` hace lo mismo con meses y años.
- Con movimiento reducido nada se desplaza ni cambia de tamaño de forma gradual. Los fundidos cortos de color y opacidad se conservan.

## Uso del calendario

- **Primer toque:** elige el día y muestra su resumen encima del calendario. **Segundo toque en el mismo día**, o el botón **Detalles:** abre sus detalles. La equis, Escape o Atrás quitan la selección. Sin un día elegido no hay ningún aviso.
- **Elegir vacaciones:** una barra con las instrucciones ocupa el lugar de la navegación. El primer toque marca el inicio y el segundo el fin; tocar dos veces el mismo día elige uno solo. El rango se ve en el calendario como vista previa y no se guarda hasta pulsar **Guardar vacaciones** en el resumen.
- **Corregir un extremo:** toca el día de inicio o el de fin, o su botón en la barra, y después la fecha nueva. Si el toque no aclara cuál cambiar, la barra ofrece **Editar inicio** y **Editar fin**. Una fecha que cruce los extremos no se aplica y se explica. Las reglas están en `domain/vacationPick.ts`.
- **Atrás** deshace lo último temporal: cierra el panel de encima, deshace un paso de las vacaciones, sale de ese modo o quita la selección. Si no hay nada temporal, vuelve al calendario y luego sale.
- **Hoy** es el número dentro de un disco. **El día elegido** es el borde alrededor de la casilla. Pueden coincidir.
- **El anillo** son las 24 horas de hoy: 00:00 arriba, 06:00 a la derecha, 12:00 abajo y 18:00 a la izquierda. El arco es el turno que se muestra arriba y el punto es la hora actual. Sin horario, o si empieza y termina a la misma hora, no hay arco y el anillo se dibuja con puntos.
- **El turno de arriba** se elige solo: el que está en curso, si no el próximo, si no uno sin horario y al final el último en terminar. Si hay varios en curso, el que empezó primero. Los de anoche cuentan hasta que terminan. Tocar otro lo muestra hasta que cambia el día o la aplicación pasa a segundo plano. Las reglas están en `domain/todayShifts.ts`.
- **Vacaciones:** su color e icono se cambian en **Ajustes, Turnos y vacaciones**. Es una preferencia, no un tipo de turno. Las copias de versiones anteriores se restauran con el aspecto inicial.

El logotipo es un anillo que vuelve a empezar donde termina, blanco sobre el azul de acento del tema claro, igual en ambos temas. Se dibuja en `src/components/logoShape.ts`. Después de cambiarlo, `pnpm icons` genera todos los iconos (necesita Node.js 22.18 o superior).

## Cómo se calculan los turnos

Las fechas son civiles (`AAAA-MM-DD`), sin hora ni zona. Una rotación guarda solo su regla: inicio, secuencia, posición inicial y fin elegido. El turno de un día sale de:

```
posición = (posición inicial + días desde el inicio) mod duración del ciclo
```

Se calcula al momento para cualquier fecha y no se guardan días generados.

**Prioridad de un día:** vacaciones, turno manual, rotación, sin turno. Los adicionales se muestran siempre. Lo que queda debajo no se borra.

**Adicionales:** no pueden ser del mismo tipo que el turno principal del día ni que otro adicional de esa fecha. Se compara el tipo, no su nombre ni su color, y se comprueba al guardar. En vacaciones, descansos y días sin turno se puede sumar cualquier turno de trabajo. Si otro cambio dejaría un adicional repetido, la aplicación pregunta antes de guardar y nunca lo quita por su cuenta. Los repetidos de versiones anteriores se conservan y aparecen en **Ajustes, Adicionales por revisar**.

**Turno manual:** tiene que ser distinto del que toca por la rotación. Para recuperar el de la rotación se quita la excepción. Las excepciones anteriores que coinciden se conservan, y el detalle del día lo explica.

**Fin de una rotación:** solo se guarda el fin que elige la persona. El fin causado por otra rotación se deduce cada vez:

- Termina el día anterior a la siguiente rotación.
- Si la siguiente empieza justo después de unas vacaciones, termina antes de esas vacaciones.
- Un fin elegido anterior siempre se respeta.

Por eso dos rotaciones no pueden cruzarse, y al editar o borrar vacaciones todo se recalcula solo.

**Historial:** si un cambio alteraría días pasados, la aplicación lo avisa y permite aplicarlo solo desde una fecha. Al cambiar el nombre u horario de un turno ya usado, puede conservarse la versión anterior en los días pasados. Los tipos en uso no se borran, se apartan de la lista.

## Datos y copias de seguridad

Los datos están en IndexedDB (`turnario`). Para cambiar el esquema, agrega una versión nueva al final de `data/migrations.ts` y nunca edites las publicadas.

En **Ajustes, Copias de seguridad**:

- **Guardar una copia** crea un archivo JSON con versión. En el teléfono abre el panel de compartir.
- **Restaurar una copia** valida el archivo completo, muestra qué contiene y pide confirmación. El reemplazo ocurre entero o no ocurre.
- Antes de restaurar se guardan los datos actuales. Se conservan las tres últimas copias internas y se puede volver a la más reciente.

El archivo no está cifrado.

**Los datos locales no son infalibles.** Se pierden al borrar los datos del navegador, al desinstalar en algunos sistemas, si se pierde el teléfono o si el sistema libera espacio. La aplicación pide almacenamiento persistente, pero el navegador puede negarlo. Conviene guardar una copia fuera del teléfono de vez en cuando.

## Limitaciones conocidas

- No hay sincronización entre dispositivos ni notificaciones.
- En iPhone, Safari puede borrar los datos de sitios no instalados que no se usan durante un tiempo, y no ofrece el botón de instalación.
- Para elegir o guardar un archivo de copia se abre el panel del sistema.
- En el calendario, el texto de las etiquetas crece hasta donde permite la casilla. El nombre completo está al tocar el día.
- Requiere un navegador de 2023 o posterior (Chrome 117, Safari 17.5).
