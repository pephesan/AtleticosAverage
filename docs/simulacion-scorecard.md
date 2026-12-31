# Simulación del scorecard: un juego completo con datos ficticios

**Objetivo:** comprobar que lo que hace el anotador durante un juego no causa problemas: que cada jugada se guarde, que los números salgan bien y que nada se pierda si se va la señal.

**Cómo se hizo:** se abre la pantalla real del scorecard en un navegador simulado y se tocan los botones uno por uno, como lo haría el anotador. La base de datos es una copia de mentira en memoria; la base real no se toca.

**Dónde está:** `src/components/__tests__/simulacion-juego.test.tsx`. Se corre con `npm test` (junto con las demás pruebas) o sola con:

```
npx vitest run src/components/__tests__/simulacion-juego.test.tsx
```

**Resultado:** 13 de 13 pasos correctos. El juego completo se juega en unos 9 segundos.

---

## 1. El caso de uso

**Juego:** Atléticos visita a **Diablos de Prueba**, a 5 entradas, el 10 de enero de 2027. Como somos visitantes, bateamos primero (la alta de cada entrada).

**Roster ficticio:**

| Orden | Jugador | # | Posición |
|---|---|---|---|
| 1 | Luis Ramírez | 2 | CF |
| 2 | Diego Torres | 7 | SS |
| 3 | Marco Herrera | 24 | 1B |
| 4 | Iván Castillo | 33 | C |
| 5 | Raúl Mendoza | 15 | 3B |
| 6 | Pablo Núñez | 9 | LF |
| 7 | Omar Vega | 11 | 2B |
| 8 | Hugo Salas | 5 | RF |
| 9 | Toño Ríos | 21 | P |
| Banca | Beto Lara | 8 | LF, también P (llegó tarde) |
| Banca | Gael Cruz | 14 | 2B, también SS (llegó tarde) |

---

## 2. Guion del juego y qué se comprueba en cada paso

| Paso | Qué hace el anotador | Qué se comprueba |
|---|---|---|
| 0. Abrir | Abre el scorecard | Carga el lineup, sabe que batea Atléticos primero y muestra a Luis al bat |
| 1ª alta | Sencillo, base por bolas, ponche, **doble de Iván que trae a Luis y Diego**, elevado al CF, rola | Las 2 carreras se acreditan a quien anotó; Iván lleva 2 impulsadas solas; al 3er out sale "¡3 outs!" |
| 1ª baja | Ponche, hit, out, out | Toño lanza solo (es el P del lineup); al 3er out regresa a batear Atléticos |
| 2ª alta | **Jonrón de Omar**. Anota por error un sencillo a Hugo y toca **"Me equivoqué, deshacer"**. Ponche, error, doble play | El jonrón cuenta carrera e impulsada; lo deshecho desaparece de la base; el doble play cuenta 2 outs |
| 2ª baja | Base por bolas, jonrón, carrera. **Primer error de Diego (SS)**. Out, ponche, out | Jonrón del rival + corredor = 2 carreras; el error queda guardado |
| 3ª alta | Sencillo de Diego. **📵 Se va la señal.** Triple de Marco (anota Diego), elevado de sacrificio de Iván (anota Marco). **📶 Vuelve la señal.** Ponche, línea | Sin señal: la pantalla muestra 5 carreras aunque la base tiene 3. Al volver la señal se sube todo en orden y las referencias a las jugadas pendientes se corrigen solas |
| 3ª baja | **Segundo error de Diego** → la app sugiere cambiarlo por **Gael** (juega SS de secundaria y está en la banca). Toca "Hacer el cambio". Hit, hit, carrera, out, out, ponche | La sugerencia aparece al 2º error con el jugador correcto; el cambio se guarda (sale Diego, entra Gael de SS) |
| 4ª alta | Base por bolas de Omar y **robo de base**. Sencillo, ponche, **doble de Luis que trae a Omar y Hugo**. **Batea Gael en lugar de Diego**: rola. Elevado | El robo queda guardado; el cambio de la entrada anterior se respeta en el orden al bat |
| 4ª baja | **Cambio de pitcher: entra Beto.** Anota por error una base por bolas y la deshace. Ponche, ponche, out | El pitcheo nuevo se acredita a Beto; lo deshecho no cuenta |
| 5ª alta | Ponche, elevado, rola | |
| 5ª baja y fin | Hit, out, out, out → **"Se acabó el juego"** → elige a Toño como ganador → **Guardar resultado** | Se guarda W 7-3 con Toño ganador y se recalculan las estadísticas |
| Revisión | | Box score, estadísticas de cada jugador, pitcheo y MVP (abajo) |
| La afición | Abre el link sin cuenta | Ve el marcador final y el jugador del juego, sin botones para anotar |

---

## 3. Resultado de la simulación

### Marcador

| | 1 | 2 | 3 | 4 | 5 | C | H | E |
|---|---|---|---|---|---|---|---|---|
| Atléticos | 2 | 1 | 2 | 2 | 0 | **7** | 7 | 2 |
| Diablos de Prueba | 0 | 2 | 1 | 0 | 0 | **3** | 5 | |

### Bateo (todo comprobado contra lo que guarda la app)

| Jugador | VB | H | C | CI | Notas |
|---|---|---|---|---|---|
| Luis Ramírez | 3 | 2 | 1 | 2 | Sencillo, doble play, doble |
| Diego Torres | 1 | 1 | 2 | 0 | Base por bolas, sencillo; salió en la 3ª |
| Marco Herrera | 3 | 1 | 1 | 1 | Triple |
| Iván Castillo | 2 | 1 | 0 | 3 | El elevado de sacrificio no cuenta como VB |
| Raúl Mendoza | 3 | 0 | 0 | 0 | |
| Pablo Núñez | 3 | 0 | 0 | 0 | |
| Omar Vega | 1 | 1 | 2 | 1 | Jonrón, base por bolas, 1 robo |
| Hugo Salas | 2 | 1 | 1 | 0 | El sencillo deshecho no cuenta |
| Toño Ríos | 2 | 0 | 0 | 0 | Se embasó por error |
| Gael Cruz | 1 | 0 | 0 | 0 | Entró de cambio |

### Pitcheo

| Pitcher | IP | H | C | BB | K | Decisión |
|---|---|---|---|---|---|---|
| Toño Ríos | 3.0 | 4 | 3 | 1 | 3 | Ganó |
| Beto Lara | 2.0 | 1 | 0 | 0 | 2 | |

**Jugador del juego:** #11 Omar Vega (1-1, 1 HR, 1 CI, 2 C, 1 BR).

---

## 4. Lo que la simulación sí cubre y lo que no

**Sí cubre**, con la pantalla real y la lógica real:
- Anotar cada tipo de jugada, el cambio de entrada al tercer out y el fin del juego
- Deshacer jugadas, tanto al bat como en el pitcheo
- Corredores que anotan en la jugada de otro y robos de base
- Errores a la defensa, la sugerencia de cambio y la sustitución
- Cambio de pitcher
- Quedarse sin señal a media entrada y recuperarla
- Las estadísticas, el MVP y la vista de la afición

**No cubre**, y por eso conviene la fase 2:
- Cómo se ve y qué tan cómodo es tocar los botones en un celular de verdad, al sol, con prisa
- Que el celular se bloquee o se cierre el navegador a media subida
- Dos personas anotando el mismo juego a la vez (la app está pensada para un solo anotador)
- La conexión real con Supabase (permisos y tiempo de respuesta)

---

## 5. Roadmap

### Fase 1 — Simulación automática ✅ (hecha)
- [x] Juego ficticio completo en la pantalla real, con datos de mentira
- [x] Se corre sola con `npm test`, antes de cada cambio a la app
- [x] Encontró y quedaron corregidos 2 errores reales: una jugada se perdía si se anotaba mientras se subía lo guardado sin señal, y los avisos en vivo no se quitaban

### Fase 2 — Juego de práctica en el celular (30 minutos, antes del siguiente juego real)
Crear en Admin un juego de prueba, por ejemplo "Práctica" con la fecha de hoy, y que **el anotador real, en su celular**, siga este guion:

- [ ] Pasar lista: marcar a 2 jugadores como "llegó tarde"
- [ ] Armar el lineup con **Lineup automático** y revisar que las 9 posiciones queden cubiertas
- [ ] Anotar 2 entradas completas, alta y baja
- [ ] Anotar un doble con un corredor que anota; revisar que se acredita la carrera y la impulsada
- [ ] Equivocarse a propósito y tocar **"Me equivoqué, deshacer"**
- [ ] Tocar una casilla del scorecard y corregir una jugada
- [ ] **Poner el celular en modo avión**, anotar 2 jugadas, quitar el modo avión y ver que el aviso de "pendiente" se quita solo
- [ ] Marcar 2 errores al mismo jugador y aceptar la sugerencia de cambio
- [ ] Cambiar de pitcher y sumar algunos lanzamientos
- [ ] Mientras tanto, **otra persona abre el link de "Compartir en vivo"** y confirma que ve las jugadas al momento
- [ ] Terminar el juego y revisar el box score y el MVP
- [ ] **Borrar el juego de práctica** desde Admin → Juegos (borra todas sus jugadas y recalcula las estadísticas)

Si algo se siente lento, confuso o falla, se anota y se corrige antes del juego real.

### Fase 3 — Primer juego real con red de seguridad
- [ ] Descargar el **respaldo en Excel** antes de empezar (Admin → Respaldo en Excel)
- [ ] **Un solo anotador** por juego
- [ ] Otra persona sigue el juego con el link en vivo, como segundo par de ojos
- [ ] Al terminar, revisar juntos el box score y corregir lo necesario (las correcciones recalculan todo)
- [ ] Descargar otro respaldo

### Fase 4 — Mejoras sugeridas después de usarlo (opcionales)
- **Candado de anotador:** avisar si alguien más ya está anotando ese juego, para evitar jugadas duplicadas
- **Simulación de "llegó a home" sin batazo:** por lanzamiento descontrolado o robo de home (existe en la app, no está en el guion)
- **Juego que se va a extra innings y juego empatado**
- **Prueba del armado del lineup en pantalla** (en la simulación el lineup ya venía armado)
- **Pruebas en un celular real automatizadas** (por ejemplo con Playwright): solo si el equipo crece o se usa en varias ligas
