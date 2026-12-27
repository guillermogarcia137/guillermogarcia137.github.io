// REDIRECCIONES DE LA PÁGINA 404
// GitHub Pages muestra 404.html cuando una dirección no existe. Este archivo mira qué se
// ha escrito y, si se parece a "presupuesto" o "precio", abre la calculadora.
(() => {
  const DESTINO = "/3d/precio/";
  const NOMBRES = new Set([
    "precio", "precios", "presio", "presios", "calcularprecio", "calculadoraprecio", "calculadoraprecios",
    "presupuesto", "presupuestos", "presupuestar", "calcularpresupuesto", "calcularpresupuestos", "calculadorapresupuesto",
    "presupuesto3d", "presupuestos3d", "precio3d", "precios3d",
    // Erratas frecuentes.
    "presuspuesto", "presuspuestos", "presupesto", "presupestos", "presupueto", "presupuetos", "presupusto", "presupustos",
    "persupuesto", "persupuestos", "prosupuesto", "prosupuestos", "presuuesto", "presupuesro", "prespuesto", "prespuestos",
    "calculadora", "calcular", "cotizacion", "cotizaciones", "cotizar", "tarifa", "tarifas", "coste", "costes",
    "budget", "price", "prices", "pricing", "quote",
  ]);

  let ruta = location.pathname;
  try { ruta = decodeURIComponent(ruta); } catch { /* Dirección mal codificada: se usa tal cual. */ }
  // Solo se atienden /nombre y /3d/nombre, para no tapar errores de otros proyectos.
  const partes = ruta.toLowerCase().split("/").filter(Boolean);
  if (partes[0] === "3d") partes.shift();
  if (partes.length !== 1) return;

  // Quita la extensión, las tildes, los espacios y los guiones: "Cotización.html" -> "cotizacion".
  const nombre = partes[0].replace(/\.html?$/, "").normalize("NFD").replace(/[^a-z0-9]/g, "");
  if (NOMBRES.has(nombre) && location.pathname !== DESTINO) {
    location.replace(DESTINO + location.search + location.hash);
  }
})();
