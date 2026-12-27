// PDF: compone el documento del cliente con jsPDF. Las medidas están en milímetros (A4).
const ANCHO = 210;
const MARGEN = 18;
const DERECHA = ANCHO - MARGEN;
// La fuente incluida en jsPDF no tiene el símbolo €, por eso se escribe EUR.
const importePdf = (valor) => `${valor.toFixed(2).replace(".", ",")} EUR`;

export function crearPdf({ presupuesto, resultado, negocio, logo, tarifas, conDesglose, margenAparte }) {
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
  let y = 16;

  function letra(tamano, negrita = false, gris = 0) {
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    doc.setFontSize(tamano);
    doc.setTextColor(gris);
  }
  function saltarSiNoCabe() {
    if (y > 272) { doc.addPage(); y = 20; }
  }
  function raya() {
    doc.setDrawColor(200);
    doc.line(MARGEN, y, DERECHA, y);
  }
  // Escribe un concepto y su importe. Los textos largos ocupan varias líneas.
  function linea(texto, importe, tipo = "normal") {
    const detalle = tipo === "detalle";
    letra(detalle ? 9 : 11, tipo === "titulo", detalle ? 110 : 0);
    const renglones = doc.splitTextToSize(texto, 130);
    renglones.forEach((renglon, i) => {
      saltarSiNoCabe();
      doc.text(renglon, MARGEN + (detalle ? 4 : 0), y);
      if (i === 0 && importe !== undefined) doc.text(importePdf(importe), DERECHA, y, { align: "right" });
      y += detalle ? 5 : 7.5;
    });
  }

  // Cabecera: negocio a la izquierda y datos del presupuesto a la derecha.
  if (logo) {
    try {
      const medidas = doc.getImageProperties(logo);
      const escala = Math.min(16 / medidas.height, 80 / medidas.width);
      doc.addImage(logo, "PNG", MARGEN, y, medidas.width * escala, medidas.height * escala);
      y += 19;
    } catch { /* Un logotipo dañado no debe impedir crear el documento. */ }
  }
  letra(14, true);
  doc.text(negocio.biz || "Presupuesto", MARGEN, y + 4, { maxWidth: 100 });
  y += 9;
  letra(9, false, 110);
  [negocio.nif && `NIF: ${negocio.nif}`, ...negocio.cont.split("\n")]
    .filter((dato) => dato && dato.trim())
    .forEach((dato) => { doc.text(dato, MARGEN, y); y += 4.5; });
  letra(20, true);
  doc.text("PRESUPUESTO", DERECHA, 22, { align: "right" });
  letra(10);
  doc.text(`Núm. ${presupuesto.num}`, DERECHA, 29, { align: "right" });
  doc.text(`Fecha: ${new Date(presupuesto.fecha).toLocaleDateString("es-ES")}`, DERECHA, 34, { align: "right" });

  y = Math.max(y, 40) + 6;
  if (presupuesto.cli) linea(`Cliente: ${presupuesto.cli}`);
  if (presupuesto.trab) linea(`Trabajo: ${presupuesto.trab}`);
  y += 3; raya(); y += 7;
  letra(11, true);
  doc.text("Concepto", MARGEN, y);
  doc.text("Importe", DERECHA, y, { align: "right" });
  y += 3; raya(); y += 8;

  // Si el margen no va aparte, se reparte entre los conceptos.
  const factor = margenAparte ? 1 : 1 + tarifas.mar / 100;
  resultado.detalle.forEach((pieza) => {
    linea(`${pieza.nombre} x${pieza.unidades}`, pieza.coste * factor, "titulo");
    if (conDesglose) {
      pieza.conceptos.filter(([, importe]) => importe > 0.005)
        .forEach(([nombre, importe]) => linea(nombre, importe * factor, "detalle"));
    } else linea(`Material: ${pieza.filamento.n}`, undefined, "detalle");
    y += 2;
  });
  [
    ["Margen", margenAparte ? resultado.margen : 0],
    [`Descuento por cantidad (${tarifas.dtop}%)`, -resultado.descuento],
    [`Urgencia (+${tarifas.urgp}%)`, resultado.urgencia],
    ["Envío", resultado.envio],
    ["Ajuste de pedido mínimo", resultado.ajusteMinimo],
  ].filter(([, importe]) => Math.abs(importe) > 0.005).forEach(([nombre, importe]) => linea(nombre, importe));

  y += 1; saltarSiNoCabe(); raya(); y += 8;
  if (tarifas.iva > 0) {
    linea("Base imponible", resultado.base);
    linea(`IVA (${tarifas.iva}%)`, resultado.iva);
  }
  saltarSiNoCabe();
  letra(14, true);
  doc.text("TOTAL", MARGEN, y);
  doc.text(importePdf(resultado.total), DERECHA, y, { align: "right" });
  y += 14;
  if (negocio.cond.trim()) linea(negocio.cond.trim(), undefined, "detalle");
  linea("Presupuesto válido durante 15 días desde la fecha de emisión.", undefined, "detalle");
  return doc;
}
