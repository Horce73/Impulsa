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

Ensayo rápido (votación de 40 s, trabajo de 60 s, imprevisto a los 15 s):

```bash
ESCENARIO=prueba-rapida npm start
```

## Cómo se juega

1. Cada persona entra con su nombre. Con 2 o más, cualquiera pulsa **Empezar el escenario**.
2. Votación: hay que caminar hasta la **Sala de reuniones** (flechas o W A S D) para votar. Termina cuando todos votan o se acaba el tiempo.
3. Trabajo: solo el líder asigna tareas; cada persona acepta y marca como hechas las suyas. Cada quien indica su nivel de estrés.
4. A mitad de la partida llega un imprevisto: se recortan los plazos y aparecen tareas nuevas.
5. Al final (tiempo, todas las tareas hechas o el líder termina) aparece el reporte.

## Cambiar el escenario sin tocar código

Los escenarios son archivos JSON en `scenarios/`. Copia `sin-liderazgo.json`, cambia textos, tiempos (en segundos), tareas e imprevistos, y arráncalo con `ESCENARIO=nombre-del-archivo npm start`. El servidor revisa el formato al arrancar.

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
- Sin voz (usar una llamada aparte), sin cuentas, sin calendario y sin panel de la consultora.
- El estrés es autoevaluado.
