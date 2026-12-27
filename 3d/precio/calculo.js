// CÁLCULO: funciones sin acceso a la página. Reciben datos y devuelven importes,
// así se pueden comprobar por separado (ver precio.test.js).

/** Convierte texto en número. Admite coma decimal y trata lo vacío o negativo como 0. */
export function leerNumero(valor) {
  const numero = parseFloat(String(valor).replace(",", "."));
  return Number.isFinite(numero) ? Math.max(0, numero) : 0;
}

export function unidadesDe(pieza) {
  return Math.max(pieza.uds, 1);
}

/** Coste de una pieza antes del margen, separado por conceptos. */
function calcularPieza(pieza, posicion, filamento, tarifas) {
  const unidades = unidadesDe(pieza);
  const horasTotales = pieza.horas * unidades;
  // El AMS (cambio de color) desperdicia más material al purgar.
  const merma = pieza.ams ? tarifas.mermaams : tarifas.merma;
  const material = (pieza.peso / 1000) * filamento.p * (1 + merma / 100) * unidades;

  const conceptos = [
    [`Material (${filamento.n}, ${pieza.peso} g x ${unidades})`, material],
    ["Electricidad", (tarifas.w / 1000) * tarifas.kwh * horasTotales],
    ["Desgaste de máquina", tarifas.des * horasTotales],
    ["Mano de obra", tarifas.mo * horasTotales],
    // Estos tres se cobran una sola vez, no por unidad.
    ["Multicolor (AMS)", pieza.ams ? tarifas.sup : 0],
    ["Postproceso", pieza.post],
    ["Diseño / modelado", pieza.dis],
  ];
  const coste = conceptos.reduce((suma, [, importe]) => suma + importe, 0);
  const nombre = pieza.nom || `Pieza ${posicion + 1}`;
  return { nombre, unidades, filamento, conceptos, coste, precio: coste * (1 + tarifas.mar / 100) };
}

/** Calcula el presupuesto completo: piezas, descuento, urgencia, envío, mínimo e IVA. */
export function calcularPresupuesto({ piezas, filamentos, tarifas, envio, urgente }) {
  const detalle = piezas.map((pieza, i) =>
    calcularPieza(pieza, i, filamentos[pieza.fi] || filamentos[0], tarifas));
  const sumar = (campo) => detalle.reduce((suma, pieza) => suma + pieza[campo], 0);
  const subtotal = sumar("precio");
  const coste = sumar("coste");

  const hayDescuento = tarifas.dtoq > 0 && sumar("unidades") >= tarifas.dtoq;
  const descuento = hayDescuento ? (subtotal * tarifas.dtop) / 100 : 0;
  const urgencia = urgente ? ((subtotal - descuento) * tarifas.urgp) / 100 : 0;
  const antesDelMinimo = subtotal - descuento + urgencia + envio;

  // El pedido mínimo es un precio final, por eso se le quita el IVA para compararlo.
  const ajusteMinimo = Math.max(0, tarifas.min / (1 + tarifas.iva / 100) - antesDelMinimo);
  const base = antesDelMinimo + ajusteMinimo;
  const iva = (base * tarifas.iva) / 100;

  const lineas = [
    ...detalle.map((pieza) => [`${pieza.nombre} x${pieza.unidades}`, pieza.precio]),
    ...[
      ["Descuento por cantidad", -descuento],
      ["Urgencia", urgencia],
      ["Envío", envio],
      ["Ajuste de pedido mínimo", ajusteMinimo],
      ["IVA", iva],
    ].filter(([, importe]) => Math.abs(importe) > 0.005),
  ];
  return { detalle, lineas, subtotal, coste, margen: subtotal - coste, descuento, urgencia, envio, ajusteMinimo, base, iva, total: base + iva };
}
