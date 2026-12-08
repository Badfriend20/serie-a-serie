# Serie a serie

PWA de seguimiento de series para cualquier persona. Cada visitante configura sus ejercicios y rutinas en su propio navegador. El enlace comparte la aplicación; no comparte los datos.

## Estado

MVP funcional: pestaña Entrenar dedicada al seguimiento, pestaña Rutinas para crear y editar, catálogo reutilizable con creación directa desde una rutina, varias rutinas seleccionables, una rutina desplegada a la vez, porcentaje y barra de avance, estado de completado, número de series por ejercicio, reordenación, notas breves por ejercicio, marcas por serie, un peso opcional por ejercicio en kg/lb, temporizador de descanso opcional con tiempo configurable por ejercicio, sonido al terminar y avisos del sistema opcionales, reinicio manual de marcas o pesos, tema claro/oscuro/sistema y acento configurable, respaldo JSON, instalación PWA y trabajo sin conexión después de la primera visita.

Consulta [docs/PRODUCTO.md](docs/PRODUCTO.md) para alcance, modelo, decisiones y siguientes ideas.

## Desarrollo

Requiere Node 22 o superior compatible con Vite 8.

```bash
npm ci
npm run dev
npm run build
npm run preview
```

El build incluye TypeScript y genera `dist/`. Para probar la instalación y el uso sin conexión, usa `npm run preview` en localhost, carga la página una vez y luego activa modo sin conexión en las herramientas del navegador. El service worker no se usa durante `npm run dev`.

El manifiesto identifica la PWA con `id`, `start_url` y `scope` en la ruta del repositorio. Backlog Quest usa otra ruta en el mismo dominio y tiene un alcance distinto. Sin embargo, [un fallo reportado en Chromium](https://issues.chromium.org/issues/572287931) puede impedir instalar una segunda PWA de ese dominio en Android: Chrome afirma que ya está instalada y el botón para abrirla falla, incluso con IDs y alcances distintos. Como alternativa temporal, elige **Crear acceso directo** en el menú de Chrome; el acceso se abrirá en Chrome. Para instalaciones completamente independientes se necesitan orígenes distintos, por ejemplo otro dominio o subdominio.

Al compartir origen, ambas apps comparten el espacio de almacenamiento del sitio aunque usen claves locales diferentes. **No borres los datos del sitio para intentar reparar la instalación**: perderías los datos locales de ambas. Exporta los respaldos antes de una futura migración de dominio, porque el nuevo origen no puede leer el almacenamiento del anterior.

## GitHub Pages

1. Crea un repositorio público vacío, por ejemplo `serie-a-serie`, y sube estos archivos a la rama `main`.
2. En **Settings → Pages → Build and deployment**, elige **GitHub Actions** como origen.
3. El workflow `.github/workflows/pages.yml` ejecuta `npm ci`, valida el build y publica `dist/` en cada push a `main`.
4. La ruta base se calcula a partir de `GITHUB_REPOSITORY`, así que funciona aunque cambies el nombre del repositorio. La URL será `https://USUARIO.github.io/REPOSITORIO/`.

```bash
git init -b main
git add .
git commit -m "Initial PWA"
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

No se necesita backend, secretos ni cuenta. La URL de Pages debe ser pública para compartirla. GitHub Pages puede requerir activar Actions como origen antes del primer despliegue.

## Datos

`localStorage` conserva los datos bajo `serie-a-serie:v1`. Cada ejercicio de una rutina tiene una nota, un descanso opcional y un peso opcional guardado internamente en kg; el campo de peso se puede editar en kg o lb con conversión automática. Los nombres anteriores con « · » muestran el texto posterior debajo del título sin modificar el dato original. El descanso predeterminado es de 90 s. La preferencia de activar el temporizador, los avisos y la unidad de peso se recuerdan entre visitas; la cuenta activa se recupera al recargar su rutina. Al terminar el descanso suena un aviso de dos tonos si la app sigue activa y el navegador permite audio. El botón de avisos solicita permiso para mostrar una notificación del sistema cuando la app está oculta y continúa ejecutándose. Al marcar la siguiente serie, omitir el descanso o desactivar los avisos, la notificación anterior se cierra. Android puede suspender la PWA, así que la notificación en segundo plano no está garantizada; el contador se corrige al volver mediante la hora de finalización guardada. El respaldo JSON versión 2 exporta rutinas, marcas, pesos, tema, acento, temporizador, avisos y unidad de peso. La importación muestra una vista previa y permite conservar pesos y apariencia actuales para los ejercicios coincidentes. Los respaldos versión 1 se aceptan, pero pueden traer pesos vacíos o ajustes predeterminados; sus preferencias de temporizador y unidad no están incluidas. No se envían rutinas a un servidor.

## Estructura

```text
src/
  components/
    atoms/       Button, TextField, Surface, ProgressBar, ToggleSwitch
    molecules/   SetTracker, ExerciseWeight, RoutineEntrySettings, RestTimerControls
    organisms/   RoutineCard, RoutinePicker, RoutineEditor
    layout/      AppShell
  pages/         TrainingPage, RoutinesPage, ExercisesPage, SettingsPage
  model.ts       Tipos y validación de respaldos
  store.ts       Acciones y persistencia local
  theme.ts       Tokens y estilos globales
  config.ts      Límites, tiempos y factores de conversión
  useRestTimer.ts Cuenta de descanso y recuperación tras recarga
  restAlerts.ts  Sonido y notificaciones al terminar el descanso
```

Cada archivo de interfaz exporta un componente. Las variaciones visuales usan propiedades transitorias de styled-components y un mismo componente base. Las páginas organizan la composición; el estado y las acciones se consultan cerca de donde se usan.

## Entrenamiento por bloques (opcional)

En Mis rutinas, abre una rutina y entra en Bloques. Crea un bloque seleccionando dos o más ejercicios disponibles, configura el descanso y guarda. Cada bloque tiene un nombre y descanso por ronda, por serie o sin temporizador automático. Se necesitan dos ejercicios para que se muestre como bloque; los ejercicios sueltos siguen funcionando como antes. En Entrenamiento cambia entre Individual y Por bloques sin reiniciar marcas ni pesos. La modalidad se guarda por rutina. Una ronda termina cuando todos los ejercicios que tienen esa serie la han marcado; pueden tener distinto número de series. Los bloques se muestran en la posición de su primer integrante y se pueden mover junto con los ejercicios individuales desde Bloques → Reordenar (también cambia el orden individual). Eliminar un bloque no elimina ejercicios. El JSON v2 incorpora los campos opcionales `grouped` y `blocks` en cada rutina (id, name, entryIds, restMode y restSeconds opcional); los respaldos anteriores siguen siendo compatibles.

## Actualizaciones manuales

En Ajustes → Actualizaciones se muestra la versión del paquete y el identificador de compilación (commit corto en GitHub Actions; fecha de build local). **Buscar actualizaciones** comprueba el service worker y espera a que termine de instalarse una versión nueva. **Actualizar ahora** solicita su activación y recarga la app cuando toma el control. El aviso automático existente usa la misma lógica; cerrarlo no descarta la actualización. Sin conexión se informa del error y se puede reintentar. No se limpian datos ni se cambia el alcance de la PWA. No se necesita backend ni reinstalarla.

Para validar el flujo, sirve dos builds consecutivos en el mismo origen con `npm run preview`, mantén la primera pestaña abierta y sustituye los archivos de `dist/` por el segundo build. Comprueba el estado sin cambios, la descarga y activación manual, el cambio de identificador y la conservación de marcas, pesos, selección y temporizador. El service worker no se registra en modo dev.

## Editor de rutinas

Mis rutinas muestra un resumen por tarjeta y abre un editor independiente al tocarla. El editor tiene tres secciones: Ejercicios (filas plegables, agregar del catálogo o crear, series, notas, descanso y orden), Bloques (selección de integrantes, descanso, modalidad y orden agrupado) y Configuración (nombre y eliminación). Los cambios de ejercicios se guardan al editar; crear o editar un bloque y renombrar una rutina requieren guardar explícitamente. Los ejercicios de otros bloques se liberan editando el bloque actual. Desagrupar no elimina ejercicios ni registros. No cambia el esquema de respaldo JSON ni las rutinas existentes.

## Experiencia de entrenamiento

La navegación inferior móvil conserva las cuatro secciones con iconos y etiquetas completas; en escritorio se convierte en navegación lateral. El selector de rutina es desplegable y recuerda la selección; cada tarjeta muestra estados de avance, tres series por fila y peso con su conversión. Las sugerencias no obligan a seguir un orden. Los bloques muestran rondas completadas y pendientes incluso con cantidades distintas de series. El minirreproductor de descanso se mantiene visible al navegar entre secciones; permite pausar, reanudar, omitir y modificar el descanso activo en pasos de 15 s (máximo 600 s), sin cambiar los tiempos configurados. El contador pausado o en ejecución se recupera al recargar la rutina activa. Como antes, Android puede suspender la ejecución en segundo plano. Ajustes permite activar vibración (si el dispositivo la admite) y plegar ejercicios completados; ambas opciones se guardan en el respaldo JSON v2 como preferencias opcionales, sin invalidar respaldos anteriores. El buscador se mantiene exclusivamente en Rutinas → Ejercicios → Agregar ejercicio, e ignora acentos y mayúsculas. Las confirmaciones usan un diálogo accesible con foco inicial en Cancelar. No se incorporan historial, duplicación de rutinas ni otras funcionalidades ajenas al lote.

### Validación visual manual

- Móvil de 320–420 px, temas claro y oscuro y cada acento: navegación con textos completos, tres series por fila, botones y modales accesibles.
- Escritorio: navegación lateral y panel de descanso sin solapamientos.
- Rutina individual y por bloques: marcar fuera de orden, rondas de distinta longitud, plegar y reabrir ejercicios, celebración al 100 %.
- Descanso: pausar, recargar, reanudar, ajustar ±15 s, cambiar de sección y omitir. Verificar avisos cuando Android permita ejecución.
- Respaldo: importar archivo anterior y exportar/importar con nuevas preferencias, conservando series, pesos y rutinas.

## Transiciones y movimiento

El movimiento se centraliza en `src/motion.ts` (140–260 ms). Los cambios de pestaña, editor y rutina tienen una entrada por opacidad sin remontar el entrenamiento al navegar. `Collapse` anima la altura de los controles desplegables y deja los controles cerrados fuera de la navegación por teclado. `useReorderMotion` usa FLIP y Web Animations API para mover los nodos existentes de ejercicios y grupos, con soporte para pulsaciones sucesivas; el estado se actualiza inmediatamente. Las barras de avance, checks, rondas, temporizador y avisos usan transiciones breves. No se añade ninguna dependencia ni se cambia el almacenamiento. Si el navegador no admite Web Animations API o el sistema solicita movimiento reducido, los cambios de disposición son inmediatos. Comprobación manual: reordenar en ambos sentidos y rápidamente, abrir/cerrar detalles, cambiar de pestaña con descanso en curso y activar movimiento reducido.

## Cronómetro, resumen y modo compacto

En Entrenar, el cronómetro de sesión se inicia manualmente (antes del calentamiento) o al marcar la primera serie, se puede pausar/reanudar y se detiene al 100 %. Se calcula por marcas de tiempo persistidas, no por ticks; continúa al recargar o dejar la app, salvo pausa explícita. Cambiar de rutina pausa la anterior y cancela su descanso. El resumen se abre al completar el entrenamiento y puede volver a consultarse antes de reiniciar las series. Incluye tiempo registrado, descanso contabilizado por el temporizador, series, repeticiones, volumen de carga y bloques/rondas; no guarda un historial de sesiones. Reiniciar series borra los registros y el reloj de esa rutina, no los pesos configurados.

La vista Compacto/Detallado se cambia directamente en Entrenar, funciona con bloques e individual y se recuerda globalmente. En compacto las series conservan botones de al menos 44 px; toca el encabezado para mostrar las notas, peso y correcciones.

### Objetivos y volumen

Cada entrada puede tener un objetivo fijo de repeticiones (total o por lado), tiempo programado o ninguno, categoría de actividad y convención de carga (total movido por repetición o dos cargas simultáneas). La migración de almacenamiento v2 a v3 y la importación de JSON v1/v2 extraen los objetivos reconocibles de los nombres legados, tomando el extremo superior del rango; conservan nombres originales, identificadores, orden, notas, marcas, pesos y bloques. El texto de repeticiones/tiempo se oculta en las tarjetas de entrenamiento en favor del objetivo estructurado. La carga se interpreta inicialmente como total registrado, sin adivinar multiplicadores; se puede cambiar en la configuración de la entrada.

Marcar una serie toma una instantánea de su peso configurado, objetivo y convención. Las repeticiones se asumen iguales al objetivo, salvo ajuste explícito después de marcar; las series antiguas sin instantánea y cargas desconocidas no se inventan. Los ejercicios por lado cuentan ambos lados; no se infiere carga de peso corporal ni calorías. Se separa el volumen de aproximación. Los tiempos de ejercicios son programados, no medidos. El JSON v2 sigue siendo compatible con respaldos anteriores y añade campos opcionales para objetivos, registros, sesión y compacto. Los cronómetros exportados se guardan como instantáneas pausadas para evitar contar el tiempo entre exportación e importación.

### Opciones unificadas y edición adaptable

En Entrenar, abre **Opciones** para cambiar descanso automático, notificaciones, modalidad y vista Compacto/Detallado con el mismo componente ToggleSwitch. Los avisos requieren autorización del navegador y descanso activo para habilitarse; si ya estaban habilitados, se pueden desactivar aun con el descanso desactivado. Sin bloques completos, la modalidad por bloques no se puede activar. El resumen, las series, los pesos y la persistencia no cambian. El editor de bloques muestra sus integrantes seleccionados y las opciones libres en una lista sin scroll anidado; las tarjetas de ejercicios conservan su encabezado y sus detalles dentro del mismo borde. Revisión manual: abrir un bloque con nombres largos, marcar/desmarcar sus miembros, cambiar de ejercicio desplegado y probar los cuatro toggles con una pantalla estrecha.

### Ciclo de vida de la sesión actual

- El porcentaje de cumplimiento y el estado finalizado son independientes. Se puede finalizar manualmente desde una sesión activa o pausada, aun con series pendientes, y abrir/cerrar su resumen sin borrar las marcas.
- El 100 % alcanzado marcando la última serie sigue finalizando automáticamente. Una sesión completa reabierta para corregir datos no se vuelve a finalizar hasta una acción de cierre o hasta volver a alcanzar el 100 % después de desmarcar.
- Reabrir conserva el identificador de sesión, cargas, repeticiones, marcas y tiempo acumulado. El tiempo fuera de la sesión finalizada no cuenta. Los cambios de marcas y repeticiones de una sesión finalizada requieren confirmación de reapertura.
- Reiniciar series está disponible también después de finalizar: confirma el reemplazo de la sesión actual, conserva los pesos configurados y deja la rutina en cero, sin sesión ni cronómetro activo. Nuevo entrenamiento es una acción separada que además inicia inmediatamente una nueva sesión con otra identidad. Aún no hay historial ni instantáneas independientes de las rutinas editadas: el resumen de la sesión actual usa la configuración actual de la rutina. Los datos anteriores no se archivan.
- En Opciones, Mostrar cronómetro controla únicamente la visibilidad del tiempo; iniciar/pausar/reanudar permanecen accesibles y el registro continúa con el cronómetro oculto. La preferencia se guarda localmente y en el respaldo v2; los respaldos antiguos siguen siendo compatibles.

### Navegación Atrás

Entrenar es la raíz. Los botones Volver a… reutilizan BackButton (flecha izquierda y botón secundario visible). El editor de bloques muestra un único regreso al nivel inmediato, no dos controles que compiten entre sí. Los cambios de pestaña principal o subsección son hermanos y no se apilan; los paneles de crear, editar y reordenar sí tienen un nivel interno. Los botones visibles y el botón Atrás del navegador/Android comparten las mismas entradas de History API. Una recarga conserva la ruta de la entrada actual; una apertura nueva comienza en Entrenar. No cambia el almacenamiento de rutinas, sesión ni descanso. Los formularios con guardado explícito deben guardarse antes de regresar; Atrás descarta los cambios del bloque aún no guardados, igual que Cancelar.

En una PWA instalada en Android, tras una interacción real se añade una única entrada de salida. Atrás desde Entrenar muestra «Pulsa Atrás nuevamente para salir.» durante 2.2 s y deja que el siguiente Atrás sea el comportamiento natural de Android/navegador. Si no se pulsa, vuelve a armar la entrada de salida. No se llama a window.close() ni se intercepta la salida en una pestaña web normal. El aviso y la salida dependen del navegador, versión de Android y del modo instalado; requieren prueba manual en el dispositivo. Chrome puede omitir entradas sin activación del usuario. La app no puede forzar su cierre como una nativa.
