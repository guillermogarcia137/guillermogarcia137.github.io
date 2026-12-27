// PANTALLA Y DATOS. Une el formulario con calculo.js, matriz.js y pdf.js.
// Los datos viven en localStorage, un almacén de texto propio de cada navegador.
import { calcularPresupuesto, leerNumero, unidadesDe } from "./calculo.js";
import { dibujarIcono, dibujarPrecio } from "./matriz.js";
import { crearPdf } from "./pdf.js";

const elemento = (id) => document.getElementById(id);
const euros = (valor) => `${valor.toFixed(2).replace(".", ",")} €`;
const horas = (valor) => `${valor.toFixed(1).replace(".", ",")} h`;
// Lo que escribe la persona se limpia antes de insertarlo como HTML.
const SIMBOLOS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const limpiar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (letra) => SIMBOLOS[letra]);

const TARIFAS = ["w", "kwh", "des", "mo", "mar", "iva", "min", "sup", "merma", "mermaams", "urgp", "dtoq", "dtop"];
const DATOS_NEGOCIO = ["biz", "nif", "cont", "cond"];
const ESTADOS = ["Presupuestado", "Aceptado", "Imprimiendo", "Listo", "Entregado", "Cobrado", "Rechazado"];
const POR_IMPRIMIR = ["Aceptado", "Imprimiendo", "Listo"];
const POR_COBRAR = [...POR_IMPRIMIR, "Entregado"];

// ---------- Datos ----------
// Se mantienen los nombres cortos de la versión anterior para poder restaurar sus copias:
// filamento {n: nombre, p: €/kg, s: stock}; pieza {nom, fi: posición del filamento, uds, post, dis…}.
const nuevaPieza = () => ({ nom: "", fi: 0, peso: 50, horas: 3, uds: 1, ams: false, post: 0, dis: 0, done: false });
let filamentos = [{ n: "PLA", p: 20, s: null }, { n: "PETG", p: 22, s: null }, { n: "TPU", p: 32, s: null }];
let logo = "";
let piezas = [nuevaPieza()];
let historial = [];
let catalogo = [];
let actual = { id: null, num: null };
let resultado = null;
let resumenTexto = "";
let piezaQueImporta = 0;

const tieneStock = (filamento) => filamento && filamento.s !== null && filamento.s !== undefined && filamento.s !== "";
const leerTarifas = () => Object.fromEntries(TARIFAS.map((id) => [id, leerNumero(elemento(id).value)]));
const leerAjustes = () => Object.fromEntries([...TARIFAS, ...DATOS_NEGOCIO].map((id) => [id, elemento(id).value]));

let relojAviso;
function avisar(texto) {
  elemento("aviso").textContent = texto;
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { elemento("aviso").textContent = ""; }, 5000);
}

function guardarEnNavegador(clave, datos) {
  try {
    localStorage.setItem(clave, JSON.stringify(datos));
    return true;
  } catch {
    avisar("El navegador no ha podido guardar los datos. Guarda una copia desde Ajustes.");
    return false;
  }
}
const guardarAjustes = () => guardarEnNavegador("p3d5", { ...leerAjustes(), fils: filamentos, logo });
const guardarHistorial = () => guardarEnNavegador("p3d5h", { list: historial });
const guardarCatalogo = () => guardarEnNavegador("p3d5c", catalogo);

function leerDelNavegador(clave) {
  try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; }
}

function aplicarAjustes(ajustes) {
  if (!ajustes) return;
  if (Array.isArray(ajustes.fils) && ajustes.fils.length) {
    filamentos = ajustes.fils.map((f) => ({ n: String(f.n ?? ""), p: leerNumero(f.p), s: tieneStock(f) ? Number(f.s) || 0 : null }));
  }
  if (typeof ajustes.logo === "string") logo = ajustes.logo;
  [...TARIFAS, ...DATOS_NEGOCIO].forEach((id) => {
    if (ajustes[id] !== undefined) elemento(id).value = ajustes[id];
  });
}

// ---------- Navegación entre secciones ----------
function abrirSeccion(nombre) {
  document.querySelectorAll("main > section").forEach((seccion) => { seccion.hidden = seccion.id !== nombre; });
  document.querySelectorAll("[data-seccion]").forEach((boton) => {
    if (boton.dataset.seccion === nombre) boton.setAttribute("aria-current", "page");
    else boton.removeAttribute("aria-current");
  });
  elemento("total-movil").hidden = nombre !== "presupuesto";
  window.scrollTo({ top: 0, behavior: "instant" });
}
document.querySelectorAll("[data-seccion]").forEach((boton) => {
  boton.addEventListener("click", () => abrirSeccion(boton.dataset.seccion));
});
document.querySelectorAll("[data-icono]").forEach((hueco) => { hueco.innerHTML = dibujarIcono(hueco.dataset.icono); });
elemento("total-movil").addEventListener("click", () => document.querySelector(".visor").scrollIntoView());

// ---------- Piezas ----------
// data-campo indica qué propiedad de la pieza cambia cada control.
function campoNumero(pieza, campo, texto) {
  return `<label>${texto}<input data-campo="${campo}" type="number" min="0" step="any" inputmode="decimal" value="${limpiar(pieza[campo])}"></label>`;
}

function pintarPiezas() {
  const opciones = (elegido) => filamentos.map((f, i) =>
    `<option value="${i}"${i === elegido ? " selected" : ""}>${limpiar(f.n)}, ${f.p} €/kg</option>`).join("");
  elemento("piezas").innerHTML = piezas.map((pieza, i) => `
    <div class="panel campos" data-pieza="${i}">
      <div class="titulo-pieza"><h2>Pieza ${i + 1}</h2>${piezas.length > 1
        ? `<button type="button" class="quitar" data-accion="quitar" aria-label="Quitar pieza ${i + 1}">✕</button>` : ""}</div>
      <label class="completo medio">Nombre<input data-campo="nom" value="${limpiar(pieza.nom)}" placeholder="Ej.: soporte de móvil"></label>
      <label class="completo medio">Filamento<select data-campo="fi">${opciones(pieza.fi)}</select></label>
      ${campoNumero(pieza, "peso", "Peso (g)")}
      ${campoNumero(pieza, "horas", "Tiempo (h)")}
      ${campoNumero(pieza, "uds", "Unidades")}
      ${campoNumero(pieza, "post", "Postproceso (€)")}
      ${campoNumero(pieza, "dis", "Diseño (€)")}
      <label class="interruptor">Usar AMS<input type="checkbox" data-campo="ams"${pieza.ams ? " checked" : ""}></label>
      <div class="fila-acciones">
        <button type="button" class="boton pequeno" data-accion="importar">Importar .3mf de Bambu Studio</button>
        <button type="button" class="boton pequeno" data-accion="catalogar">Guardar pieza</button>
      </div>
    </div>`).join("");
}

// Un único evento en el contenedor sirve para todas las piezas, también las nuevas.
elemento("piezas").addEventListener("input", ({ target }) => {
  const panel = target.closest("[data-pieza]");
  const campo = target.dataset.campo;
  if (!panel || !campo) return;
  const pieza = piezas[panel.dataset.pieza];
  if (campo === "ams") pieza.ams = target.checked;
  else pieza[campo] = campo === "nom" ? target.value : leerNumero(target.value);
  actualizarPrecio();
});
elemento("piezas").addEventListener("click", ({ target }) => {
  const accion = target.dataset.accion;
  if (!accion) return;
  const posicion = Number(target.closest("[data-pieza]").dataset.pieza);
  if (accion === "quitar") {
    piezas.splice(posicion, 1);
    pintarPiezas();
    actualizarPrecio();
  } else if (accion === "importar") {
    piezaQueImporta = posicion;
    elemento("archivo-3mf").click();
  } else guardarEnCatalogo(piezas[posicion]);
});
elemento("anadir-pieza").addEventListener("click", () => {
  piezas.push(nuevaPieza());
  pintarPiezas();
  actualizarPrecio();
});

// ---------- Piezas guardadas ----------
function guardarEnCatalogo(pieza) {
  const { nom, peso, horas: tiempo, ams, post, dis } = pieza;
  const guardada = { nom: nom || "Pieza", fn: filamentos[pieza.fi].n, peso, horas: tiempo, ams, post, dis };
  const repetida = catalogo.findIndex((otra) => otra.nom === guardada.nom);
  guardada.id = repetida >= 0 ? catalogo[repetida].id : `c${Date.now()}`;
  if (repetida >= 0) catalogo[repetida] = guardada;
  else catalogo.push(guardada);
  if (guardarCatalogo()) avisar(`Pieza guardada: ${guardada.nom}.`);
  pintarCatalogo();
}
function pintarCatalogo() {
  elemento("elegir-catalogo").innerHTML = '<option value="">Usar pieza guardada</option>'
    + catalogo.map((pieza, i) => `<option value="${i}">${limpiar(pieza.nom)}</option>`).join("");
  elemento("elegir-catalogo").disabled = !catalogo.length;
  elemento("lista-catalogo").innerHTML = catalogo.map((pieza, i) => `
    <div class="dato"><span>${limpiar(pieza.nom)}<br><small class="nota">${limpiar(pieza.peso)} g, ${limpiar(pieza.horas)} h</small></span>
    <button type="button" class="quitar" data-guardada="${i}" aria-label="Borrar ${limpiar(pieza.nom)}">✕</button></div>`).join("")
    || '<p class="nota">Pulsa «Guardar pieza» en un presupuesto para reutilizarla.</p>';
}
elemento("elegir-catalogo").addEventListener("change", ({ target }) => {
  const guardada = catalogo[target.value];
  target.value = "";
  if (!guardada) return;
  const { id, fn, ...datos } = guardada;
  piezas.push({ ...nuevaPieza(), ...datos, fi: Math.max(0, filamentos.findIndex((f) => f.n === fn)) });
  pintarPiezas();
  actualizarPrecio();
});
elemento("lista-catalogo").addEventListener("click", ({ target }) => {
  if (target.dataset.guardada === undefined) return;
  confirmarBorrado(target, () => {
    catalogo.splice(target.dataset.guardada, 1);
    guardarCatalogo();
    pintarCatalogo();
  });
});

/** Pide una segunda pulsación en tres segundos antes de borrar. */
function confirmarBorrado(boton, borrar) {
  if (boton.dataset.seguro) { borrar(); return; }
  const texto = boton.textContent;
  boton.dataset.seguro = "si";
  boton.textContent = boton.classList.contains("quitar") ? "✓" : "¿Borrar?";
  if (boton.classList.contains("quitar")) avisar("Pulsa otra vez para borrar.");
  setTimeout(() => { delete boton.dataset.seguro; boton.textContent = texto; }, 3000);
}

// ---------- Importar de Bambu Studio ----------
// Un .3mf es un ZIP. El peso y el tiempo están en Metadata/slice_info.config.
elemento("archivo-3mf").addEventListener("change", async ({ target }) => {
  const archivo = target.files[0];
  target.value = "";
  if (!archivo) return;
  if (!window.JSZip) { avisar("No se ha cargado el lector de .3mf. Comprueba la conexión y recarga la página."); return; }
  try {
    const zip = await window.JSZip.loadAsync(archivo);
    const texto = await zip.file("Metadata/slice_info.config").async("string");
    const segundos = Number(texto.match(/key="prediction"\s+value="([\d.]+)"/)?.[1] || 0);
    const gramosPorColor = [...texto.matchAll(/used_g="([\d.]+)"/g)].map((dato) => Number(dato[1]));
    const peso = Number(texto.match(/key="weight"\s+value="([\d.]+)"/)?.[1] || gramosPorColor.reduce((a, b) => a + b, 0));
    if (!segundos && !peso) throw new Error("Sin laminar");
    const pieza = piezas[piezaQueImporta];
    if (peso) pieza.peso = Math.round(peso * 10) / 10;
    if (segundos) pieza.horas = Math.round(segundos / 360) / 10;
    if (gramosPorColor.length > 1) pieza.ams = true;
    pieza.nom ||= archivo.name.replace(/(\.gcode)?\.3mf$/i, "");
    pintarPiezas();
    actualizarPrecio();
    avisar(`Importado: ${String(pieza.peso).replace(".", ",")} g y ${horas(pieza.horas)} (primera placa).`);
  } catch {
    avisar("Este archivo no tiene datos de laminado. Lamina la placa en Bambu Studio y expórtala como .3mf.");
  }
});

// ---------- Filamentos ----------
function pintarFilamentos() {
  elemento("filamentos").innerHTML = filamentos.map((f, i) => `
    <div class="fila-filamento" data-filamento="${i}">
      <input data-campo="n" value="${limpiar(f.n)}" aria-label="Nombre">
      <input data-campo="p" type="number" min="0" step="any" inputmode="decimal" value="${f.p}" aria-label="Precio por kilo">
      <input data-campo="s" type="number" step="any" inputmode="decimal" value="${tieneStock(f) ? f.s : ""}" aria-label="Stock en gramos">
      <button type="button" class="quitar" aria-label="Borrar ${limpiar(f.n)}"${filamentos.length < 2 ? " disabled" : ""}>✕</button>
    </div>`).join("");
}
elemento("filamentos").addEventListener("input", ({ target }) => {
  const filamento = filamentos[target.closest("[data-filamento]").dataset.filamento];
  const campo = target.dataset.campo;
  if (campo === "n") filamento.n = target.value;
  else if (campo === "p") filamento.p = leerNumero(target.value);
  else filamento.s = target.value === "" ? null : Number(target.value);
  pintarPiezas();
  actualizarPrecio();
  pintarPendientes();
});
elemento("filamentos").addEventListener("click", ({ target }) => {
  if (!target.matches(".quitar")) return;
  confirmarBorrado(target, () => {
    const posicion = Number(target.closest("[data-filamento]").dataset.filamento);
    filamentos.splice(posicion, 1);
    // Las piezas guardan la posición del filamento: hay que recolocarla.
    piezas.forEach((pieza) => {
      if (pieza.fi === posicion) pieza.fi = 0;
      else if (pieza.fi > posicion) pieza.fi -= 1;
    });
    pintarFilamentos();
    pintarPiezas();
    actualizarPrecio();
  });
});
elemento("anadir-filamento").addEventListener("click", () => {
  filamentos.push({ n: "Nuevo", p: 20, s: null });
  pintarFilamentos();
  pintarPiezas();
  actualizarPrecio();
});

// ---------- Precio ----------
const filaDato = ([nombre, importe]) => `<div class="dato"><dt>${limpiar(nombre)}</dt><dd>${euros(importe)}</dd></div>`;

function actualizarPrecio() {
  resultado = calcularPresupuesto({
    piezas, filamentos, tarifas: leerTarifas(),
    envio: leerNumero(elemento("envio").value), urgente: elemento("urg").checked,
  });
  const total = euros(resultado.total);
  elemento("visor-precio").innerHTML = dibujarPrecio(total);
  elemento("visor-precio").setAttribute("aria-label", total);
  elemento("total-texto").textContent = total;
  elemento("desglose").innerHTML = resultado.lineas.map(filaDato).join("");
  elemento("numero-presupuesto").textContent = actual.num || "Nuevo";
  resumenTexto = [`Presupuesto impresión 3D${actual.num ? ` ${actual.num}` : ""}`,
    ...resultado.lineas.map(([nombre, importe]) => `${nombre}: ${euros(importe)}`), `TOTAL: ${total}`].join("\n");
  elemento("whatsapp").href = `https://wa.me/?text=${encodeURIComponent(resumenTexto)}`;
  guardarAjustes();
}
[...TARIFAS, ...DATOS_NEGOCIO, "envio", "urg"].forEach((id) => elemento(id).addEventListener("input", actualizarPrecio));

// ---------- Guardar y abrir presupuestos ----------
function siguienteNumero() {
  const mayor = historial.reduce((max, p) => Math.max(max, parseInt(String(p.num).slice(2), 10) || 0), 0);
  // El último número se recuerda aparte para no repetirlo si se borra ese presupuesto.
  const siguiente = Math.max(mayor, Number(leerDelNavegador("p3d5n")) || 0) + 1;
  guardarEnNavegador("p3d5n", siguiente);
  return `P-${String(siguiente).padStart(3, "0")}`;
}

function guardarPresupuesto() {
  actualizarPrecio();
  let presupuesto = historial.find((p) => p.id === actual.id);
  if (!presupuesto) {
    presupuesto = { id: Date.now(), num: siguienteNumero(), fecha: new Date().toISOString() };
    historial.unshift(presupuesto);
    actual = { id: presupuesto.id, num: presupuesto.num };
  }
  Object.assign(presupuesto, {
    cli: elemento("cli").value, trab: elemento("trab").value, envio: elemento("envio").value, urg: elemento("urg").checked,
    // fn y fp guardan nombre y precio por si después se borra el filamento.
    pieces: piezas.map((pieza) => ({ ...pieza, fn: filamentos[pieza.fi].n, fp: filamentos[pieza.fi].p })),
    tot: resultado.total, cost: resultado.coste, neto: resultado.base,
  });
  cambiarEstado(presupuesto, elemento("estado").value);
  const guardado = guardarHistorial();
  pintarListas();
  actualizarPrecio();
  return { presupuesto, guardado };
}

function abrirPresupuesto(presupuesto, duplicar = false) {
  actual = duplicar ? { id: null, num: null } : { id: presupuesto.id, num: presupuesto.num };
  elemento("cli").value = presupuesto.cli || "";
  elemento("trab").value = presupuesto.trab || "";
  elemento("envio").value = presupuesto.envio || 0;
  elemento("urg").checked = Boolean(presupuesto.urg);
  elemento("estado").value = duplicar ? "Presupuestado" : presupuesto.estado;
  piezas = presupuesto.pieces.map(({ fn, fp, ...datos }) => {
    let fi = filamentos.findIndex((f) => f.n === fn);
    if (fi < 0) fi = filamentos.push({ n: fn || "Filamento", p: leerNumero(fp), s: null }) - 1;
    return { ...nuevaPieza(), ...datos, fi, done: !duplicar && Boolean(datos.done) };
  });
  if (!piezas.length) piezas = [nuevaPieza()];
  pintarFilamentos();
  pintarPiezas();
  actualizarPrecio();
  abrirSeccion("presupuesto");
}

function cambiarEstado(presupuesto, estado) {
  presupuesto.estado = estado;
  if (estado === "Cobrado") presupuesto.fcob ||= new Date().toISOString();
  if (actual.id === presupuesto.id) elemento("estado").value = estado;
}
const presupuestoDe = (control) => historial.find((p) => String(p.id) === control.closest("[data-id]")?.dataset.id);
const opcionesEstado = (elegido) => ESTADOS.map((e) => `<option${e === elegido ? " selected" : ""}>${e}</option>`).join("");
const selectorEstado = (p) => `<label>Estado<select data-estado>${opcionesEstado(p.estado)}</select></label>`;

// ---------- Pendientes ----------
function resumenPendientes(lista) {
  const sinHacer = lista.flatMap((p) => p.pieces).filter((pieza) => !pieza.done);
  const sumar = (campo) => sinHacer.reduce((suma, pieza) => suma + pieza[campo] * unidadesDe(pieza), 0);
  return `<div class="panel"><div class="dato"><span>Tiempo de impresión</span><strong>${horas(sumar("horas"))}</strong></div>
    <div class="dato"><span>Filamento necesario</span><strong>${Math.round(sumar("peso"))} g</strong></div></div>`;
}
function tareaPieza(pieza, i) {
  const unidades = unidadesDe(pieza);
  return `<label class="tarea"><input type="checkbox" data-hecha="${i}"${pieza.done ? " checked" : ""}>
    <span>${limpiar(pieza.nom || `Pieza ${i + 1}`)} x${unidades}<br><small class="nota">${limpiar(pieza.fn)}, ${Math.round(pieza.peso * unidades)} g, ${horas(pieza.horas * unidades)}</small></span></label>`;
}
function pintarPendientes() {
  const lista = historial.filter((p) => POR_IMPRIMIR.includes(p.estado));
  const escasos = filamentos.filter((f) => tieneStock(f) && f.s < 200).map((f) => `${f.n} (${Math.round(f.s)} g)`);
  const trabajos = lista.map((p) => `
    <article class="panel trabajo" data-id="${limpiar(p.id)}">
      <header><span><strong>${limpiar(p.cli || "Sin cliente")}</strong><br><span class="nota">${limpiar(p.num)}${p.trab ? `, ${limpiar(p.trab)}` : ""}</span></span>
      <span class="nota">${p.pieces.filter((pieza) => pieza.done).length} de ${p.pieces.length}</span></header>
      ${p.pieces.map(tareaPieza).join("")}
      <div class="controles">${selectorEstado(p)}<button type="button" class="boton" data-accion="abrir">Abrir</button></div>
    </article>`).join("");
  elemento("lista-pendientes").innerHTML =
    (escasos.length ? `<p class="panel alerta">Queda poco filamento: ${limpiar(escasos.join(", "))}</p>` : "")
    + (lista.length ? resumenPendientes(lista) + trabajos
      : '<p class="panel nota">No hay impresiones pendientes. Aparecen aquí al cambiar un presupuesto a «Aceptado».</p>');
  elemento("texto-pendientes").textContent = lista.length ? `Pendientes (${lista.length})` : "Pendientes";
}

/** Marca una pieza como impresa, descuenta el filamento y ajusta el estado del trabajo. */
function marcarPieza(presupuesto, posicion, hecha) {
  const pieza = presupuesto.pieces[posicion];
  pieza.done = hecha;
  if (actual.id === presupuesto.id && piezas[posicion]) piezas[posicion].done = hecha;
  const filamento = filamentos.find((f) => f.n === pieza.fn);
  if (tieneStock(filamento)) {
    const gramos = pieza.peso * unidadesDe(pieza);
    filamento.s = Math.round((filamento.s + (hecha ? -gramos : gramos)) * 10) / 10;
  }
  const terminadas = presupuesto.pieces.filter((p) => p.done).length;
  if (terminadas === presupuesto.pieces.length) cambiarEstado(presupuesto, "Listo");
  else cambiarEstado(presupuesto, terminadas ? "Imprimiendo" : "Aceptado");
  guardarAjustes();
  pintarFilamentos();
}

// ---------- Historial ----------
function pintarHistorial() {
  elemento("lista-historial").innerHTML = historial.map((p) => `
    <article class="panel trabajo" data-id="${limpiar(p.id)}">
      <header><span><strong>${limpiar(p.cli || "Sin cliente")}</strong><br><span class="nota">${limpiar(p.num)}, ${new Date(p.fecha).toLocaleDateString("es-ES")}${p.trab ? `, ${limpiar(p.trab)}` : ""}</span></span>
      <strong>${euros(p.tot || 0)}</strong></header>
      <div class="controles">${selectorEstado(p)}
        <label>Coste real (€)<input data-real type="number" min="0" step="any" inputmode="decimal" value="${limpiar(p.real)}"></label>
        <div class="fila-acciones">
          <button type="button" class="boton" data-accion="abrir">Abrir</button>
          <button type="button" class="boton" data-accion="duplicar">Duplicar</button>
          <button type="button" class="boton" data-accion="borrar">Borrar</button>
        </div></div>
    </article>`).join("") || '<p class="panel nota">Aquí aparecerán los presupuestos que guardes.</p>';
}

const mesDeCobro = (p) => (p.fcob || p.fecha || "").slice(0, 7);
const beneficio = (p) => (p.neto || 0) - (p.real ?? p.cost ?? 0);
const sumarLista = (lista, valor) => lista.reduce((suma, p) => suma + valor(p), 0);
const cobradosEn = (mes) => historial.filter((p) => p.estado === "Cobrado" && mesDeCobro(p) === mes);

function pintarResumenMes() {
  const cobrados = cobradosEn(new Date().toISOString().slice(0, 7));
  const porCobrar = historial.filter((p) => POR_COBRAR.includes(p.estado));
  elemento("resumen-mes").innerHTML = `<h2>Este mes</h2><dl>${[
    ["Cobrado", sumarLista(cobrados, (p) => p.tot || 0)],
    ["Por cobrar", sumarLista(porCobrar, (p) => p.tot || 0)],
    ["Beneficio estimado", sumarLista(cobrados, beneficio)],
  ].map(filaDato).join("")}</dl><p class="nota">El beneficio usa el coste real si lo has escrito; si no, el calculado.</p>`;
}

function pintarGrafico() {
  const hoy = new Date();
  const meses = [5, 4, 3, 2, 1, 0].map((atras) => {
    const fecha = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - atras, 1));
    const lista = cobradosEn(fecha.toISOString().slice(0, 7));
    return {
      nombre: fecha.toLocaleDateString("es-ES", { month: "short", timeZone: "UTC" }),
      ingresos: sumarLista(lista, (p) => p.tot || 0), ganancia: sumarLista(lista, beneficio),
    };
  });
  const maximo = Math.max(...meses.map((mes) => mes.ingresos));
  if (!maximo) {
    elemento("grafico").innerHTML = '<h2>Ingresos por mes</h2><p class="nota">El gráfico aparece cuando marcas un presupuesto como «Cobrado».</p>';
    return;
  }
  const columnas = meses.map((mes, i) => {
    const altura = (mes.ingresos / maximo) * 105;
    const alturaGanancia = Math.min(altura, (Math.max(0, mes.ganancia) / maximo) * 105);
    const x = i * 50 + 10;
    return `<rect class="barra-ingresos" x="${x}" y="${130 - altura}" width="30" height="${altura}"/>
      <rect class="barra-beneficio" x="${x}" y="${130 - alturaGanancia}" width="30" height="${alturaGanancia}"/>
      <text x="${x + 15}" y="${124 - altura}">${mes.ingresos ? Math.round(mes.ingresos) : ""}</text><text x="${x + 15}" y="146">${mes.nombre}</text>`;
  }).join("");
  const descripcion = meses.map((mes) => `${mes.nombre}: ${euros(mes.ingresos)}`).join("; ");
  elemento("grafico").innerHTML = `<h2>Ingresos por mes (€)</h2><svg viewBox="0 0 300 152" role="img" aria-label="${descripcion}">${columnas}</svg>
    <p class="nota leyenda"><span><i></i>Cobrado</span><span><i></i>Beneficio</span></p>`;
}

function pintarListas() {
  pintarPendientes();
  pintarHistorial();
  pintarResumenMes();
  pintarGrafico();
}

// Pendientes e historial comparten las mismas acciones.
["lista-pendientes", "lista-historial"].forEach((id) => {
  elemento(id).addEventListener("change", ({ target }) => {
    const presupuesto = presupuestoDe(target);
    if (!presupuesto || target.dataset.real !== undefined) return;
    if (target.dataset.hecha !== undefined) marcarPieza(presupuesto, Number(target.dataset.hecha), target.checked);
    else cambiarEstado(presupuesto, target.value);
    guardarHistorial();
    pintarListas();
  });
  elemento(id).addEventListener("click", ({ target }) => {
    const accion = target.dataset.accion;
    if (!accion) return;
    const presupuesto = presupuestoDe(target);
    if (accion === "borrar") confirmarBorrado(target, () => borrarPresupuesto(presupuesto));
    else abrirPresupuesto(presupuesto, accion === "duplicar");
  });
});
// El coste real se guarda al escribir, sin repintar la lista para no perder el cursor.
elemento("lista-historial").addEventListener("input", ({ target }) => {
  if (target.dataset.real === undefined) return;
  presupuestoDe(target).real = target.value === "" ? null : leerNumero(target.value);
  guardarHistorial();
  pintarResumenMes();
  pintarGrafico();
});
function borrarPresupuesto(presupuesto) {
  historial = historial.filter((p) => p !== presupuesto);
  if (actual.id === presupuesto.id) actual = { id: null, num: null };
  guardarHistorial();
  pintarListas();
  actualizarPrecio();
}

// ---------- Botones de guardar y enviar ----------
elemento("guardar").addEventListener("click", () => {
  const { presupuesto, guardado } = guardarPresupuesto();
  if (guardado) avisar(`Presupuesto ${presupuesto.num} guardado.`);
});
elemento("nuevo").addEventListener("click", () => abrirPresupuesto({ pieces: [] }, true));
elemento("copiar").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resumenTexto);
    avisar("Texto copiado.");
  } catch { avisar("El navegador no permite copiar. Usa el botón de WhatsApp."); }
});
elemento("crear-pdf").addEventListener("click", () => {
  if (!window.jspdf) { avisar("No se ha cargado el generador de PDF. Comprueba la conexión y recarga la página."); return; }
  const { presupuesto } = guardarPresupuesto();
  const negocio = Object.fromEntries(DATOS_NEGOCIO.map((id) => [id, elemento(id).value]));
  const documento = crearPdf({
    presupuesto, resultado, negocio, logo, tarifas: leerTarifas(),
    conDesglose: elemento("pdf-desglose").checked, margenAparte: elemento("pdf-margen").checked,
  });
  const cliente = presupuesto.cli.trim().replace(/[^\wÀ-ÿ]+/g, "-");
  documento.save(`${presupuesto.num}${cliente ? `-${cliente}` : ""}.pdf`);
  avisar(`PDF de ${presupuesto.num} creado.`);
});

// ---------- Logotipo ----------
function pintarLogo() {
  elemento("imagen-logo").hidden = elemento("quitar-logo").hidden = !logo;
  if (logo) elemento("imagen-logo").src = logo;
}
// Se reduce a 300 px de ancho para que quepa en el almacén del navegador.
elemento("archivo-logo").addEventListener("change", async ({ target }) => {
  if (!target.files[0]) return;
  try {
    const imagen = new Image();
    imagen.src = URL.createObjectURL(target.files[0]);
    await imagen.decode();
    const escala = Math.min(1, 300 / imagen.width);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, imagen.width * escala);
    lienzo.height = Math.max(1, imagen.height * escala);
    lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    URL.revokeObjectURL(imagen.src);
    logo = lienzo.toDataURL("image/png");
    pintarLogo();
    guardarAjustes();
  } catch { avisar("No se puede abrir esa imagen. Prueba con un PNG o JPG."); }
});
elemento("quitar-logo").addEventListener("click", () => {
  logo = "";
  elemento("archivo-logo").value = "";
  pintarLogo();
  guardarAjustes();
});

// ---------- Copia de seguridad ----------
elemento("guardar-copia").addEventListener("click", () => {
  const copia = { cfg: leerAjustes(), fils: filamentos, logo, H: { list: historial }, C: catalogo };
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([JSON.stringify(copia)], { type: "application/json" }));
  enlace.download = "presupuestos-3d-copia.json";
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
});
elemento("restaurar-copia").addEventListener("click", () => elemento("archivo-copia").click());
elemento("archivo-copia").addEventListener("change", async ({ target }) => {
  const archivo = target.files[0];
  target.value = "";
  if (!archivo) return;
  try {
    const copia = JSON.parse(await archivo.text());
    if (!copia.cfg || !Array.isArray(copia.H?.list)) throw new Error("No es una copia");
    if (historial.length && !confirm("La copia sustituirá los presupuestos de este navegador. ¿Continuar?")) return;
    aplicarAjustes({ ...copia.cfg, fils: copia.fils, logo: copia.logo });
    historial = normalizarHistorial(copia.H.list);
    if (Array.isArray(copia.C)) catalogo = copia.C;
    actual = { id: null, num: null };
    piezas = [nuevaPieza()];
    pintarTodo();
    if (guardarHistorial() && guardarCatalogo()) avisar("Copia restaurada.");
  } catch { avisar("Ese archivo no es una copia de la calculadora."); }
});

/** Las copias pueden venir incompletas: asegura los campos que usan las listas. */
function normalizarHistorial(lista) {
  return lista.map((p) => ({
    ...p, estado: ESTADOS.includes(p.estado) ? p.estado : "Presupuestado",
    pieces: (Array.isArray(p.pieces) ? p.pieces : []).map((pieza) => {
      const completa = { ...nuevaPieza(), ...pieza };
      ["peso", "horas", "uds", "post", "dis"].forEach((campo) => { completa[campo] = leerNumero(completa[campo]); });
      return completa;
    }),
  }));
}

// ---------- Apariencia ----------
elemento("apariencia").value = document.documentElement.dataset.apariencia || "";
elemento("apariencia").addEventListener("change", ({ target }) => {
  if (target.value) document.documentElement.dataset.apariencia = target.value;
  else delete document.documentElement.dataset.apariencia;
  try { localStorage.setItem("p3d-apariencia", target.value); } catch { /* Solo dura esta visita. */ }
});

// ---------- Arranque ----------
function pintarTodo() {
  pintarLogo();
  pintarFilamentos();
  pintarPiezas();
  pintarCatalogo();
  pintarListas();
  actualizarPrecio();
}
elemento("estado").innerHTML = opcionesEstado("Presupuestado");
aplicarAjustes(leerDelNavegador("p3d5"));
historial = normalizarHistorial(leerDelNavegador("p3d5h")?.list || []);
catalogo = leerDelNavegador("p3d5c") || [];
pintarTodo();
abrirSeccion("presupuesto");
