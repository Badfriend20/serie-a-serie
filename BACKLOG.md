# Backlog de ideas futuras — Serie a Serie

> Estado: propuesta documentada el 7 de diciembre de 2026. **No aprobada para implementación.** No forma parte del MVP PWA actual. Requiere decisión explícita antes de iniciar cualquier fase.

## SAS-FUT-001 — Aplicación nativa móvil y complemento Wear OS

**Objetivo:** evolucionar de un contador de series a un acompañante de entrenamiento que permita guardar el teléfono, operar desde la muñeca, recibir avisos de descanso y correlacionar los datos de la sesión con métricas del reloj. Mantener la PWA independiente, gratuita de usar sin cuenta y compatible con el respaldo JSON actual.

Prioridad futura: alta por interés de producto; sin fecha ni compromiso de desarrollo. Plataforma inicial propuesta: Android + Galaxy Watch con Wear OS (familia Galaxy Watch 4 y posteriores compatibles); confirmar modelos, versiones y permisos antes de construir. iOS/watchOS y relojes con otros sistemas quedan fuera del primer alcance.

### 1. Referencias visuales aprobadas como concepto

![Cuatro pantallas conceptuales de Serie a Serie para Wear OS](docs/wear-os-concept.svg)

[Ver SVG a tamaño completo](docs/wear-os-concept.svg). Recreación vectorial de las cuatro carátulas presentadas en la conversación; valores ilustrativos, no datos reales ni diseño final aprobado para producción. Son pantallas de una app de reloj, no esferas del sistema.

| Vista | Contenido | Interacción |
| --- | --- | --- |
| Ejercicio actual | Rutina y porcentaje, nombre, peso en unidad elegida, repeticiones si están registradas, series pendientes/completadas | Completar o corregir serie, navegar entre ejercicios, cambiar peso mediante control secundario |
| Descanso | Cuenta regresiva prominente, anillo de avance, frecuencia cardíaca si disponible | +15 s, omitir, pausa/reanudación y ajuste adicional según controles del teléfono |
| Descanso terminado | Confirmación visual, siguiente ejercicio/serie, vibración | Continuar vuelve al ejercicio, no marca automáticamente una serie |
| Entrenamiento | Tiempo activo, pulso, calorías estimadas si disponibles | Pausar, continuar o finalizar con confirmación |

Diseño: pantallas redondas, fondo oscuro, texto alto contraste, menta para acciones positivas, azul para descanso, rojo para pulso/acciones destructivas, sin depender únicamente del color. Controles táctiles adecuados, texto sin cortes, navegación con corona/bisel cuando aplique, estado de conexión discreto y datos ausentes con «—». Adoptar tokens existentes cuando sea posible; respetar accesibilidad, tamaño de pantalla y ahorro de energía. Probar en emulador y reloj físico. Para bloques, mostrar nombre del bloque, ronda y ejercicio pendiente, respetando el orden flexible.

### 2. Arquitectura propuesta (por validar)

- Mantener React 19 + TypeScript + Vite + styled-components + Zustand de la PWA. No cambiar su publicación, datos ni experiencia para conseguir el APK.
- React Native para móvil; Kotlin y Jetpack Compose for Wear OS para reloj. React Native no sustituye el desarrollo del cliente Wear OS. Evaluar Capacitor como alternativa de menor coste si la prioridad cambia a reutilizar toda la interfaz web: también admite módulos nativos.
- Extraer lógica pura compartida de modelos, validaciones, unidades, rutinas, bloques, sesiones, progreso y temporizadores; conservar Atomic Design en interfaces. Revisar primero `src/model.ts`, `src/store.ts`, `src/uiState.ts`, `src/useRestTimer.ts`, `src/restAlerts.ts` y tokens. No asumir que basta copiar componentes DOM a React Native.
- Adaptadores de persistencia: localStorage para web, SQLite u otra persistencia durable para móvil, almacenamiento local ligero y cola de acciones en reloj. No exigir servidor, cuenta ni acceso a internet para entrenamiento local. La PWA y app nativa no comparten automáticamente sus bases; transferencia inicial por JSON.
- Preservar importación de respaldos v1/v2, rutinas, catálogo, marcas, pesos en kg internamente, notas, bloques, orden, acento, modo, unidad, preferencias de temporizador y avisos; auditar campos de sesión vigentes antes de migrar. Migraciones versionadas, no pérdida silenciosa de datos.
- Propuesta de monorepo, no crear carpetas todavía:

```text
apps/
  web/
  mobile/
  wear-os/
packages/
  core/
  types/
  training-engine/
  health-adapters/
  storage/
  design-tokens/
```

El reloj no ejecutará directamente el core TypeScript: compartir contratos versionados (JSON Schema o equivalente) y fixtures de prueba para Kotlin/TS, evitando duplicar reglas de negocio sin validación.

### 3. Comunicación bidireccional teléfono ↔ reloj

Google Wear OS Data Layer API mediante módulo Android nativo accesible desde React Native y cliente Kotlin. Mismo applicationId y firma compatible en ambas apps; verificar configuración debug/release y Play App Signing. No construir servidor propio para este enlace. Data Layer depende de Google Play services, dispositivos compatibles y conectividad disponible; no es una API para iPhone ni relojes arbitrarios.

- MessageClient para comandos inmediatos con nodo conectado; no asumir entrega duradera ni exactamente una vez.
- DataClient para snapshots persistentes y sincronización eventual; enviar cambios importantes sin transmitir cada tick; no usar un único DataItem sobrescribible como cola de eventos.
- CapabilityClient/NodeClient para detectar aplicación complementaria y conexión. Mostrar sincronizando, desconectado y pendiente.
- El móvil será autoridad inicial del estado confirmado. El reloj conserva último snapshot y admite acciones offline de la sesión conocida con actualización optimista, cola durable y confirmación/rechazo posterior. Iniciar una sesión completamente nueva desde reloj desconectado se pospone hasta definir autoridad y resolución; en conectado se permite.
- Cada comando incluye protocolVersion, actionId UUID, deviceId, sessionId, entryId y setIndex o roundId cuando aplique, expectedRevision, timestamp y payload. El móvil aplica transaccionalmente, deduplica por actionId, devuelve ACK con revisión y snapshot. Reintentos con backoff; reconciliar al reconectar y descartar comandos de sesiones antiguas con explicación. Usar operaciones explícitas setCompleted=true/false en lugar de toggle.
- Resolver conflictos por versión y reglas de dominio, no solo por reloj de pared. Impedir que una acción tardía resucite sesión finalizada o restablecida. Si existe una discrepancia, conservar registro y permitir recuperar/revisar antes de descartar trabajo local.
- Sincronizar estado inicial, selección de rutina, modo individual/bloques, ejercicio y serie, progreso, marcas, peso, descanso, pausa y finalización. Enviar métricas por lotes con timestamps; evitar streaming innecesario.

| Operación | Teléfono | Reloj |
| --- | --- | --- |
| Seleccionar rutina e iniciar | Sí | Sí, conectado en MVP |
| Completar/desmarcar serie | Sí | Sí |
| Cambiar ejercicio o peso | Sí | Sí |
| Extender, omitir, pausar o reanudar descanso | Sí | Sí |
| Pausar, continuar, finalizar anticipadamente | Sí | Sí |
| Consultar pulso y métricas disponibles | Sí | Sí |
| Editar catálogo, rutinas y bloques complejos | Sí | No en MVP |

### 4. Temporizador, notificaciones y trabajo en segundo plano

Sin app de reloj, probar primero la notificación existente de la PWA reflejada mediante Galaxy Wearable → Ajustes del reloj → Notificaciones → Notificaciones de aplicaciones (habilitar navegador o PWA si aparece). No garantiza ejecución puntual si Android suspende la PWA.

En nativo, implementar servicio/planificación compatible con las restricciones vigentes de Android/Wear OS, notificación de entrenamiento y controles; valorar foreground service, tipos y permisos apropiados, alarmas cuando estén justificadas y permitidas. No simular reproducción multimedia ni pedir permisos de alarma exacta sin justificación. Validar con pantalla bloqueada, ahorro de energía y procesos recreados. No prometer aviso puntual tras force-stop, permisos revocados o restricciones del fabricante.

Contrato orientativo de descanso:

```ts
interface RestTimerSnapshot {
  timerId: string;
  sessionId: string;
  entryId: string;
  setIndex?: number;
  roundId?: string;
  startedAt: number;
  endsAt: number | null;
  remainingMs?: number; // al pausar
  revision: number;
  status: 'running' | 'paused' | 'completed' | 'cancelled';
}
```

Transmitir deadline y revisión, calcular tiempo restante localmente (reloj monotónico durante ejecución, reconciliar timestamps al recuperar), persistir el estado y reprogramar tras cambios. Reloj puede avisar sin enlace si recibió el deadline y el aviso local sigue programado. Extender/omitir cancela o reemplaza aviso anterior; no generar aviso obsoleto cuando llegue una revisión nueva. Si un dispositivo desconectado no conoce una cancelación, puede avisar de un plazo anterior: reconciliar al reconectar y mostrar estado desconectado.

Preferencias independientes: sonido teléfono, notificación teléfono, vibración reloj, mostrar contador/tiempo de entrenamiento. Evitar duplicar alerta local y reflejada usando reglas de bridging y un identificador por timerId/revisión. Cerrar aviso al avanzar de serie, omitir o desactivar. Respetar DND, permisos y ajustes del usuario.

### 5. Ciclo de sesión e historial

Conservar estados actuales y sus casos de finalizar antes de completar, continuar y reiniciar series sin iniciar automáticamente otra sesión. Formalizar transiciones inactivo → activo ↔ pausado → finalizado (completo o parcial); permitir reabrir/continuar la misma sesión según reglas del producto, con nueva revisión, sin duplicar historial. Separar finalización, nuevo entrenamiento y reinicio en estado inactivo. Definir si pausa de entrenamiento pausa también descanso y mantener la misma semántica en ambos clientes.

Antes del historial avanzado, capturar eventos con timestamps, ID de sesión y origen; no presentar tiempo de serie real si solo conocemos cuándo se marcó completada. Para medir intervalos activos, incorporar inicio explícito o un mecanismo validado. Guardar snapshot histórico de nombres, series, pesos y modalidad para que editar una rutina no reescriba el pasado. Repeticiones reales por serie requieren campo opcional y decisión de producto (no inferir de una nota). Volumen solo cuando existan carga y repeticiones válidas, distinguiendo peso por lado/total y ejercicio corporal. Registrar descansos, transiciones, tiempo activo y pausas con semántica clara.

Resumen futuro: tiempo total/activo, series realizadas/planeadas, volumen cuando calculable, FC media/máxima, calorías estimadas, gráfico temporal con eventos, comparativa individual/bloques y evolución. Incluir sesiones parciales finalizadas. Datos ausentes se muestran como no disponibles, no como cero. Descanso adaptativo futuro: FC como dato complementario, nunca único indicador de recuperación muscular ni recomendación médica automática.

### 6. Biometría y salud

Dos integraciones independientes:

1. **Health Services en Wear OS:** usar ExerciseClient y capacidades disponibles para pulso durante entrenamiento, duración y calorías estimadas si soportadas. Solicitar permisos según versión y propósito; manejar falta de sensor, lecturas inválidas, permiso revocado y otras sesiones de ejercicio activas. Enviar muestras con timestamps y calidad; no inferir FC máxima si faltan datos representativos. Samsung Health Sensor SDK queda como opción si se requiere una capacidad específica y se cumplen sus requisitos.
2. **Health Connect en Android:** importar/exportar datos consentidos, según permisos y registros realmente disponibles. Samsung Health puede sincronizar con Health Connect, pero el retraso y granularidad no garantizan pulso en vivo. Escribir sesiones con identificador y origen, evitando duplicar entrenamientos al coexistir con Samsung Health. Evaluar `react-native-health-connect` y compatibilidad de versiones antes de adoptarlo. Peso, composición, sueño, pasos, distancia u oxígeno son extensiones opcionales; no presuponer disponibilidad ni acceso continuo.

Privacidad local-first: pedir permisos granulares en contexto, permitir entrenamiento sin biometría, mostrar fuente/unidad/fecha y distinguir estimaciones. Historial y exportación de salud opcionales, con eliminación y revocación claras; excluir datos biométricos del respaldo habitual salvo elección explícita. No publicar datos personales en este repositorio. Validar políticas de Google Play Health y requisitos de divulgación si se distribuye. HealthKit y watchOS son otra fase, no equivalentes directos a Data Layer.

### 7. Instalación y distribución de la app de reloj

**Uso personal y desarrollo:** generar APK Android y APK Wear OS compatibles, con firma e identificador coherentes. Activar opciones de desarrollador del reloj (tocar versión de software varias veces), depuración ADB e inalámbrica, usar misma red cuando proceda y emparejar con Android Studio o terminal:

```bash
adb pair IP_RELOJ:PUERTO_VINCULACION
adb connect IP_RELOJ:PUERTO_DEPURACION
adb devices
adb -s IP_RELOJ:PUERTO_DEPURACION install -r serie-a-serie-wear.apk
```

Puertos de ejemplo a reemplazar por los reales; versiones antiguas pueden usar otro flujo. Instalar APK móvil firmado de forma compatible. Una actualización con -r conserva datos si firma, package ID y versión son compatibles. Desactivar depuración tras instalar; no necesita PC durante uso normal.

**Pruebas compartidas:** distribución de pruebas internas en Google Play para teléfono y Wear OS, con testers autorizados y configuración/form factor de reloj. Requiere cuenta de desarrollador y cumplir requisitos de publicación aplicables. **Producción:** opcional, después de validar calidad y políticas. No es requisito para el prototipo personal. No incluir credenciales ni keystores en Git.

### 8. Roadmap y alcance

Cada fase requiere autorización independiente; no iniciar desde este documento.

| ID | Fase | Alcance / dependencia | Complejidad orientativa |
| --- | --- | --- | --- |
| F01 | Core compartido | Auditoría y extracción con pruebas de regresión PWA y JSON | Media |
| F02 | App Android React Native | Paridad funcional, importación/exportación, tema, rutinas y bloques | Media-alta |
| F03 | Temporizadores nativos | Persistencia, notificaciones, controles y pruebas de fondo | Media-alta |
| F04 | Wear OS MVP | Cuatro pantallas, instalación, sincronización bidireccional, vibración, desconexión | Alta |
| F05 | Pulso en vivo | Health Services, permisos, muestras y resumen básico | Alta |
| F06 | Historial local | Sesiones completas/parciales, métricas y gráficas fiables | Media-alta |
| F07 | Health Connect | Importación/exportación opcional y deduplicación | Media-alta |
| F08 | Análisis y descanso adaptativo | Tendencias, recuperación cardiovascular, comparativas | Alta |
| F09 | Detección de repeticiones | Investigación con sensores y validación por ejercicio | Muy alta |
| F10 | iOS/watchOS | Evaluación independiente de capacidades, costes y distribución | Alta |

MVP nativo propuesto = F01–F05 (incluye las cuatro pantallas, enlace bidireccional y pulso si disponible); F06 en adelante explícitamente fuera. F04 es el diferenciador prioritario; validar Data Layer en un prototipo mínimo antes de invertir en migración completa. La detección automática no es requisito ni garantía de precisión.

### 9. Criterios de aceptación para cuando se autorice el MVP

- [ ] PWA sigue funcionando, instalándose y conservando sus datos sin cambios de comportamiento.
- [ ] Importar respaldo compatible mantiene rutinas, bloques, pesos, preferencias y progreso; versión antigua se valida y migra sin pérdida silenciosa.
- [ ] Teléfono y reloj instalados con misma firma/ID se detectan sin backend.
- [ ] Iniciar en teléfono y completar/desmarcar en reloj, y viceversa, converge sin duplicados.
- [ ] Modo individual y por bloques conserva reglas de ronda, distintas cantidades de series, aproximaciones y descanso opcional.
- [ ] Cambiar peso, extender/omitir/pausar descanso y pausar/continuar sesión se refleja en ambos.
- [ ] Finalizar parcial, continuar según regla definida y dejar rutina inactiva sin iniciar otra funcionan desde ambos clientes.
- [ ] Aviso de descanso vibra una vez en reloj en condiciones soportadas y cierra el anterior; respeta permisos y preferencias.
- [ ] Con pantalla bloqueada, ahorro de energía y navegación a otra app, comprobar comportamiento real de alertas y documentar limitaciones.
- [ ] Desconectar durante un descanso: cuenta local continúa; al reconectar, eventos pendientes se reconcilian sin duplicados ni acciones tardías sobre otra sesión.
- [ ] Probar acciones simultáneas, mensajes perdidos/repetidos/desordenados, reloj reiniciado, móvil reiniciado, reloj de pared cambiado, batería baja y sesión que cruza medianoche.
- [ ] Pulso disponible se muestra con fuente y timestamp; no bloquear entrenamiento cuando no hay sensor, permiso o conexión.
- [ ] Las cuatro pantallas de referencia funcionan en reloj físico, con legibilidad y controles accesibles.
- [ ] Instalación y actualización ADB mantienen datos; no publicar en tiendas sin decisión explícita.

### 10. Referencias técnicas para retomar (revalidar al implementar)

- [Wear OS Data Layer](https://developer.android.com/training/wearables/data/overview)
- [Sincronizar datos y mensajes](https://developer.android.com/training/wearables/data)
- [Health Services en Wear OS](https://developer.android.com/health-and-fitness/health-services)
- [Health Connect](https://developer.android.com/health-and-fitness/guides/health-connect)
- [Conectar y depurar un reloj](https://developer.android.com/training/wearables/get-started/debugging)
- [Distribuir apps Wear OS](https://developer.android.com/training/wearables/packaging)
- [Notificaciones Wear OS](https://developer.android.com/training/wearables/notifications)
- [Foreground services Android](https://developer.android.com/develop/background-work/services/fgs)
- [React Native: módulos nativos](https://reactnative.dev/docs/native-platform)
- [react-native-health-connect](https://github.com/matinzd/react-native-health-connect)

Decisiones pendientes: modelo y versión real del reloj, RN/Capacitor definitivo, almacenamiento móvil, permisos/estrategia de ejecución en segundo plano, política offline y reanudación de sesión, distribución y alcance de biometría. Estas referencias orientan el diseño; no certifican compatibilidad futura ni constituyen una implementación.

## SAS-FUT-002 — Corrección manual de la duración de un entrenamiento

**Estado:** propuesta del 12 de diciembre de 2026, pendiente de aprobación. No implementar ahora. Dependencia: decisión explícita de incorporar historial local de sesiones (relacionado con SAS-FUT-001, sección 5 y fase F06, pero aplicable también a la PWA sin migración nativa).

**Objetivo:** evitar que un olvido al detener el temporizador distorsione las estadísticas históricas. Ejemplo ilustrativo: una sesión de 45 minutos queda registrada como 85 minutos porque el contador siguió activo después de salir del gimnasio.

### Alcance propuesto

- Permitir corregir la duración desde el resumen de una sesión finalizada antes de guardarla y, posteriormente, desde su detalle en el historial.
- Mostrar duración registrada y duración corregida; permitir introducir horas, minutos y segundos, confirmar, cancelar o restablecer la duración original.
- Conservar el tiempo original y los eventos de la sesión; guardar la corrección como dato separado, con fecha de modificación. No alterar series, pesos, repeticiones, descansos ni progreso.
- Validar valores positivos y coherencia con los intervalos conocidos; si una corrección contradice eventos registrados, mostrar una advertencia y definir cómo resolverla antes de guardar. No recalcular automáticamente métricas biométricas ni tiempos por ejercicio sin evidencia suficiente.
- Usar la duración corregida para totales, promedios y comparativas de duración, mostrando que fue editada manualmente. Definir al implementar la diferencia entre duración total y activa y cómo se corrige cada una.
- Mantener la misma identidad de sesión al editar, evitar duplicados y conservar compatibilidad con respaldo/importación JSON versionados. No modificar el temporizador de una sesión activa como efecto secundario.

### Criterios de aceptación futuros

- [ ] Corregir una sesión cuyo temporizador quedó activo tras terminar el entrenamiento.
- [ ] Corregir tanto sesiones completas como parciales finalizadas; cancelar o restaurar el valor original.
- [ ] Conservar los datos originales y reflejar la duración corregida en resumen e historial, sin duplicar la sesión.
- [ ] Validar entradas inválidas y discrepancias con marcas de tiempo; no inventar datos ausentes.
- [ ] Persistir y restaurar la corrección mediante el respaldo cuando se autorice el historial.
- [ ] No introducir historial, cambios de interfaz ni comportamiento nuevo en el MVP actual como parte de esta propuesta.

Prioridad y diseño de interfaz por decidir cuando se apruebe el historial.
