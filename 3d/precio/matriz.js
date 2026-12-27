// MATRIZ DE PUNTOS: dibuja cifras e iconos propios como círculos SVG.
// Cada texto representa una fila; "#" es un punto encendido.
const CIFRAS = {
  0: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  3: [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ",": ["..", "..", "..", "..", "..", ".#", "#."],
  " ": [".", ".", ".", ".", ".", ".", "."],
  "€": ["..###", ".#...", "####.", ".#...", "####.", ".#...", "..###"],
};

const ICONOS = {
  recibo: ["#######", "#.....#", "#.###.#", "#.....#", "#.###.#", "#.....#", "#.#.#.#", ".#.#.#."],
  cubo: ["...#...", ".##.##.", "#.....#", "##...##", "#.###.#", "#..#..#", ".#.#.#.", "...#..."],
  barras: [".......", ".....##", ".....##", "..##.##", "..##.##", "..##.##", "##.##.#", "#######"],
  mandos: [".#.....", "###.###", ".#.....", ".......", ".....#.", "###.###", ".....#.", "......."],
};

function dibujar(filas, clase = "") {
  const ancho = filas[0].length;
  let puntos = "";
  filas.forEach((fila, y) => {
    [...fila].forEach((punto, x) => {
      const encendido = punto === "#";
      if (!encendido && !clase) return; // En los iconos no hacen falta los apagados.
      puntos += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r=".4"${encendido ? "" : ' class="apagado"'}/>`;
    });
  });
  return `<svg class="${clase}" viewBox="0 0 ${ancho} ${filas.length}" aria-hidden="true">${puntos}</svg>`;
}

/** Une las cifras con una columna vacía y completa con puntos apagados hasta el ancho mínimo. */
export function dibujarPrecio(texto, anchoMinimo = 41) {
  const filas = Array.from({ length: 7 }, (_, y) =>
    [...texto].map((letra) => (CIFRAS[letra] || CIFRAS[" "])[y]).join("."));
  return dibujar(filas.map((fila) => fila.padStart(anchoMinimo, ".")), "matriz");
}

export function dibujarIcono(nombre) {
  return dibujar(ICONOS[nombre]);
}
