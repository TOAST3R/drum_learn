# Baquetas

App para practicar batería: ejercicios de manos con metrónomo y canciones a la velocidad que quieras.
No hay nada que instalar: abre `index.html` en Chrome (o `python3 -m http.server` y entra en http://localhost:8000).

- La pista por la que llegan las notas: `js/highway.js`
- Ejercicios de serie: `js/exercises.js`
- Canciones, ajustes y ejercicios propios se guardan solo en el navegador. `index.html` y `localhost` guardan por separado: usa siempre el mismo.
- Series (`js/series.js`): unos compases de cada ejercicio, el resultado, un descanso y el siguiente. Se puede apagar para tocar sin parar.
- Retos: elige batería por USB o micrófono (acústica o pad, con auriculares), conéctalo en Chrome o Edge y ajusta el retardo una vez. Cada ejercicio tiene bronce, plata y oro.
- Perfiles: nombre, nivel y medallas (`js/profile.js`). También se guardan solo en el navegador: si borras sus datos, se pierden.
- Teclas: espacio empieza o para, flechas arriba y abajo cambian la velocidad.
