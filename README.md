# Impulsa: oficina virtual (prototipo)

Un equipo entra a una oficina 2D en el navegador, elige líder por votación, reparte tareas con plazo, enfrenta un imprevisto y recibe un reporte de coaching.

## Correr la demo (una sola computadora hace de servidor)

```bash
npm install
npm start            # compila el cliente y abre el servidor en el puerto 3100
```

Las demás personas, conectadas a la misma red wifi, abren `http://IP-DEL-SERVIDOR:3100`.
Para ver la IP: `hostname -I` (Linux), `ipconfig` (Windows) o `ipconfig getifaddr en0` (Mac).
Si no conectan, revisa que el firewall permita el puerto 3100.

### Voz (LiveKit)

1. En LiveKit Cloud, abre tu proyecto y copia la URL y una clave (Settings > API Keys).
2. Copia `.env.example` como `.env` y completa `LIVEKIT_URL`, `LIVEKIT_API_KEY` y `LIVEKIT_API_SECRET`. El `.env` no se sube a git.
3. Reinicia el servidor: en la consola debe decir `voz: LiveKit`.

Cada persona oye solo a quienes están en su misma sala del mapa. El botón **Silenciarme** está en la tarjeta de tu personaje y los silenciados llevan un micrófono tachado. El micrófono pide HTTPS (Tailscale Funnel) o `localhost`; por `http://IP` de la red local no funciona. Sin `.env`, la oficina funciona igual, sin voz.

Ensayo rápido (votación de 40 s, trabajo de 60 s, imprevisto a los 15 s):

```bash
ESCENARIO=prueba-rapida npm start
```

## Cómo se juega

1. Cada persona entra con su nombre. En la sala de espera se elige el escenario; con 2 o más, cualquiera pulsa **Empezar el escenario**.
2. Votación: hay que caminar hasta la **Sala de reuniones** (flechas o W A S D) para votar. Termina cuando todos votan o se acaba el tiempo.
3. Trabajo: solo el líder asigna tareas; cada persona acepta y marca como hechas las suyas. Cada quien indica su nivel de estrés.
4. A mitad de la partida llega un imprevisto: se recortan los plazos y aparecen tareas nuevas.
5. Al final (tiempo, todas las tareas hechas o el líder termina) aparece el reporte.

Durante la partida:

- **Misiones:** cada persona recibe 3 misiones cortas al azar (por ejemplo, escribir desde la Sala de reuniones o apoyar a quien pidió ayuda). El juego las marca solo.
- **Habilidades blandas:** Comunicación, Colaboración, Empatía y Organización suman puntos por acciones: mensajes (hasta 10), aceptar tareas, asignarlas, terminarlas a tiempo, apoyar a alguien y cumplir misiones. Se ven en el panel y en el reporte.
- **Estrés:** quedarse 10 s en la Cafetería baja el estrés un nivel. Quien marca "Necesito ayuda" aparece en el panel de los demás; si alguien a 2 casillas o menos pulsa **Apoyar**, le baja el estrés un nivel.

## Cambiar el escenario sin tocar código

Los escenarios son archivos JSON en `scenarios/`. Copia `sin-liderazgo.json`, cambia el `id`, los textos, los tiempos (en segundos), las tareas y los imprevistos, y reinicia el servidor: el escenario nuevo aparece en el selector de la sala de espera. Un archivo con errores se avisa en la consola y se salta. `ESCENARIO=id npm start` elige cuál aparece primero.

Si el escenario trae `perfiles` (ver `caracteres-distintos.json`), al empezar se reparte uno en secreto a cada persona; solo su dueño lo ve, y el reporte los revela al final.

## Desarrollo

```bash
npm run dev:server   # servidor con recarga
npm run dev:client   # Vite en http://localhost:5173
npm test             # lógica del juego
npm run typecheck
```

| Carpeta | Contenido |
|---|---|
| `server/game.ts` | Reglas: fases, votación, tareas, imprevistos |
| `server/report.ts` | Métricas y notas de coaching |
| `server/index.ts` | Socket.IO y archivos estáticos |
| `shared/types.ts` | Tipos y mapa de la oficina |
| `src/` | Interfaz en React |

## Límites del prototipo

- Una sola partida a la vez, guardada en memoria: si se reinicia el servidor, se pierde.
- Sin cuentas, sin calendario y sin panel de la consultora.
- Los puntos de habilidades miden acciones dentro del juego, no la habilidad real de la persona.
- El estrés es autoevaluado.
