/* =========================================================
   STOCK DE RNG — código para la planilla de Google
   Se pega en la planilla: Extensiones > Apps Script.
   No hace falta tocar nada de acá.

   Hoja "Stock":   una fila por prenda y talle. La columna
                   "Cantidad" es lo único que se edita a mano.
                   Vacía = no se controla (siempre disponible).
                   0 = agotado (el talle deja de verse en la tienda).
   Hoja "Pedidos": cada pedido que alguien manda desde la tienda.
   ========================================================= */

const HOJA_STOCK = "Stock";
const HOJA_PEDIDOS = "Pedidos";

function hoja_(nombre, encabezado, textoEn) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(nombre);
  if (!h) {
    h = ss.insertSheet(nombre);
    h.appendRow(encabezado);
    h.setFrozenRows(1);
    h.getRange(1, 1, 1, encabezado.length).setFontWeight("bold");
    if (textoEn) h.getRange(textoEn).setNumberFormat("@");
  }
  return h;
}
const stock_ = () => hoja_(HOJA_STOCK, ["Prenda", "Talle", "Cantidad", "id (no tocar)"], "B:B");
const pedidos_ = () => hoja_(HOJA_PEDIDOS, ["Fecha", "Nombre", "Pedido", "Total", "Entrega", "Nota"]);

function leer_() {
  const h = stock_();
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, 4).getValues()
    .map((f, i) => ({ fila: i + 2, prenda: f[0], talle: String(f[1]), cant: f[2], id: String(f[3]) }));
}
const clave_ = (id, talle) => id + "|" + talle;
const texto_ = v => { const s = String(v == null ? "" : v).slice(0, 2000); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const responder_ = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);

/* La tienda pregunta cuánto stock hay (y suma las prendas nuevas a la hoja) */
function doGet(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hay = new Set(leer_().map(f => clave_(f.id, f.talle)));
    const prendas = JSON.parse((e && e.parameter && e.parameter.prendas) || "[]");
    const nuevas = [];
    prendas.slice(0, 300).forEach(p => (p.talles || []).slice(0, 20).forEach(t => {
      const k = clave_(p.id, t);
      if (!hay.has(k)) { hay.add(k); nuevas.push([texto_(p.nombre).slice(0, 120), texto_(t).slice(0, 20), "", texto_(p.id).slice(0, 80)]); }
    }));
    if (nuevas.length) { const h = stock_(); h.getRange(h.getLastRow() + 1, 1, nuevas.length, 4).setValues(nuevas); }

    const stock = {};
    leer_().forEach(f => { stock[clave_(f.id, f.talle)] = f.cant === "" ? null : Math.max(0, Number(f.cant) || 0); });
    return responder_({ ok: true, stock });
  } finally {
    lock.releaseLock();
  }
}

/* La tienda avisa que alguien mandó un pedido: se descuenta y se anota */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const pedido = JSON.parse(e.postData.contents);
    const porClave = {};
    leer_().forEach(f => { porClave[clave_(f.id, f.talle)] = f; });
    const h = stock_();
    const faltantes = [];
    (pedido.items || []).slice(0, 50).forEach(i => {
      const f = porClave[clave_(i.id, i.talle)];
      if (!f || f.cant === "") return;              // sin control de stock
      const actual = Math.max(0, Number(f.cant) || 0);
      const cant = Math.max(0, Math.floor(Number(i.cant) || 0));
      if (cant > actual) faltantes.push(f.prenda + " talle " + f.talle);
      f.cant = Math.max(0, actual - cant);
      h.getRange(f.fila, 3).setValue(f.cant);
    });
    pedidos_().appendRow([
      new Date(), texto_(pedido.nombre), texto_(pedido.detalle), texto_(pedido.total), texto_(pedido.entrega),
      faltantes.length ? "Revisar: no alcanzaba el stock de " + faltantes.join(", ") : "",
    ]);
    return responder_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
