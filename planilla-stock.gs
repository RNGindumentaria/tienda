/* =========================================================
   STOCK Y RNG CLUB — código para la planilla de Google
   Se pega en la planilla: Extensiones > Apps Script.
   No hace falta tocar nada de acá.

   La primera vez (y cada vez que se pega una versión nueva):
     1. Elegí la función "configurarClub" arriba y tocá "Ejecutar".
        Google pide permisos (planilla, mandar emails, tareas
        automáticas): aceptalos.
     2. Implementar > Administrar implementaciones > editar (lápiz)
        > Versión: "Nueva versión" > Implementar.

   STOCK
   Hoja "Stock":   una fila por prenda y talle. La columna
                   "Cantidad" es lo único que se edita a mano.
                   Vacía = no se controla (siempre disponible).
                   0 = agotado (el talle deja de verse en la tienda).
   Hoja "Pedidos": cada pedido que alguien manda desde la tienda.
                   Al poner "Entregado" en la columna Estado, se le
                   suman los puntos del club a la clienta.

   RNG CLUB
   "Club Clientas":   las clientas registradas y sus puntos.
   "Club Puntos":     cada movimiento de puntos. Para sumar o restar
                      a mano, agregá una fila: Fecha, Email, (Temporada
                      vacía = la actual), Motivo "ajuste" o "devolución"
                      y los Puntos (con "-" adelante para restar).
   "Club Cupones":    los cupones ganados.
   "Club Historias":  pedidos de puntos por historia: tildá "Aprobar".
   "Club Valores":    pesos por punto, niveles, tope... se cambian acá.
   "Club Temporadas": fechas de cada temporada.
   ========================================================= */

const TIENDA_URL = "https://rngindumentaria.github.io/tienda/";
const HOJA_STOCK = "Stock";
const HOJA_PEDIDOS = "Pedidos";
const HOJA_CLIENTAS = "Club Clientas";
const HOJA_PUNTOS = "Club Puntos";
const HOJA_CUPONES = "Club Cupones";
const HOJA_HISTORIAS = "Club Historias";
const HOJA_VALORES = "Club Valores";
const HOJA_TEMPORADAS = "Club Temporadas";
const HOJA_SESIONES = "Club Sesiones";

const COLS_PEDIDOS = ["Fecha", "Nombre", "Pedido", "Total", "Entrega", "Nota", "Email", "Total ropa pagado", "Cupón", "Estado", "Puntos"];
const ESTADOS_PEDIDO = ["Pendiente", "Entregado", "Cancelado"];
const PREMIOS = ["Envío gratis", "10% OFF", "20% OFF"];

const VALORES_INICIALES = [
  ["Pesos por punto", 1000, "Cada cuántos pesos de ropa se suma 1 punto. Ajustar cada temporada: ticket promedio dividido 40."],
  ["Puntos para envío gratis", 80, "Nivel 1."],
  ["Puntos para 10% OFF", 160, "Nivel 2."],
  ["Puntos para 20% OFF", 240, "Nivel 3."],
  ["Puntos por cumpleaños", 40, "Se dan solos en el mes del cumple, una vez por temporada."],
  ["Puntos por historia", 40, "Al tildar Aprobar en la hoja Club Historias, una vez por temporada."],
  ["Puntos de bienvenida", 10, "Al crear la cuenta, una sola vez."],
  ["Tope de descuento por cupón ($)", "", "Vacío = sin tope. Ej: 150000 = el % se calcula sobre hasta $150.000 de compra."],
];
const CLAVES_VALORES = ["pesosPorPunto", "nivel1", "nivel2", "nivel3", "cumple", "historia", "bienvenida", "tope"];

const TEMPORADAS_INICIALES = [
  ["Invierno 2027", "invierno", "01/03/2027", "31/08/2027", "30/09/2027"],
  ["Verano 2027-28", "verano", "01/09/2027", "29/02/2028", "30/03/2028"],
  ["Invierno 2028", "invierno", "01/03/2028", "31/08/2028", "30/09/2028"],
  ["Verano 2028-29", "verano", "01/09/2028", "28/02/2029", "30/03/2029"],
];

/* ---------- Ayudas generales ---------- */

function hoja_(nombre, encabezado, textoEn) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(nombre);
  if (!h) {
    h = ss.insertSheet(nombre);
    h.appendRow(encabezado);
    h.setFrozenRows(1);
    h.getRange(1, 1, 1, encabezado.length).setFontWeight("bold");
    if (textoEn) [].concat(textoEn).forEach(r => h.getRange(r).setNumberFormat("@"));
  } else if (h.getLastColumn() < encabezado.length) {
    // La hoja ya existía con menos columnas (ej. Pedidos de antes del club): se agregan las nuevas
    const desde = h.getLastColumn() + 1;
    h.getRange(1, desde, 1, encabezado.length - desde + 1).setValues([encabezado.slice(desde - 1)]).setFontWeight("bold");
  }
  return h;
}
const stock_ = () => hoja_(HOJA_STOCK, ["Prenda", "Talle", "Cantidad", "id (no tocar)"], "B:B");
const pedidos_ = () => hoja_(HOJA_PEDIDOS, COLS_PEDIDOS);
const clientas_ = () => hoja_(HOJA_CLIENTAS, ["Email", "Nombre", "Teléfono", "Instagram", "Cumpleaños", "Alta", "Puntos de la temporada"], ["C:C", "E:E"]);
const puntos_ = () => hoja_(HOJA_PUNTOS, ["Fecha", "Email", "Temporada", "Motivo", "Puntos", "Detalle"]);
const cupones_ = () => hoja_(HOJA_CUPONES, ["Código", "Email", "Temporada", "Premio", "Creado", "Vence", "Usado", "Aviso de vencimiento"], "F:F");
const historias_ = () => hoja_(HOJA_HISTORIAS, ["Fecha", "Email", "Nombre", "Instagram", "Comentario", "Aprobar", "Estado"]);
const valoresHoja_ = () => hoja_(HOJA_VALORES, ["Valor", "Número", "Para qué sirve"]);
const temporadasHoja_ = () => hoja_(HOJA_TEMPORADAS, ["Temporada", "Tipo (invierno o verano)", "Se suman puntos desde", "Se suman puntos hasta", "Los cupones valen hasta"], "C:E");
const sesiones_ = () => hoja_(HOJA_SESIONES, ["Token", "Email", "Vence"], "A:C");

// Filas de una hoja (sin el encabezado), con su número de fila
function filas_(h, columnas) {
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, columnas).getValues().map((v, i) => ({ fila: i + 2, v }));
}

const clave_ = (id, talle) => id + "|" + talle;
const texto_ = v => { const s = String(v == null ? "" : v).slice(0, 2000); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const responder_ = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
const email_ = v => String(v || "").trim().toLowerCase();
const zona_ = () => Session.getScriptTimeZone() || "America/Argentina/Buenos_Aires";

// Fechas como número AAAAMMDD, para comparar fácil
function ymd_(d) {
  if (d instanceof Date) return Number(Utilities.formatDate(d, zona_(), "yyyyMMdd"));
  const m = String(d || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]) : 0;
}
const hoy_ = () => ymd_(new Date());
const textoFecha_ = n => n ? `${String(n % 100).padStart(2, "0")}/${String(Math.floor(n / 100) % 100).padStart(2, "0")}/${Math.floor(n / 10000)}` : "";
const fechaDe_ = n => new Date(Date.UTC(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100));
const diasEntre_ = (a, b) => Math.round((fechaDe_(b) - fechaDe_(a)) / 86400000);
function sumarDias_(n, dias) {
  const d = fechaDe_(n); d.setUTCDate(d.getUTCDate() + dias);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}

function mail_(para, asunto, cuerpo) {
  try { MailApp.sendEmail({ to: para, subject: asunto, body: cuerpo, name: "RNG Girls and Boys" }); }
  catch (e) { console.log("No se pudo mandar el email a " + para + ": " + e); }
}

/* ---------- Valores y temporadas ---------- */

function valores_() {
  const v = {};
  VALORES_INICIALES.forEach((f, i) => { v[CLAVES_VALORES[i]] = f[1]; });
  const porNombre = {};
  filas_(valoresHoja_(), 2).forEach(f => { porNombre[String(f.v[0]).trim()] = f.v[1]; });
  VALORES_INICIALES.forEach((f, i) => {
    const x = porNombre[f[0]], k = CLAVES_VALORES[i];
    if (x === undefined) return;                       // fila borrada: queda el valor inicial
    if (k === "tope") v.tope = x;
    else if (x !== "" && Number(x) >= 0) v[k] = Number(x);
  });
  if (!(v.pesosPorPunto > 0)) v.pesosPorPunto = 1000;
  v.tope = Number(v.tope) > 0 ? Number(v.tope) : null;
  return v;
}
function niveles_(v) {
  return [v.nivel1, v.nivel2, v.nivel3].map((p, i) => ({ puntos: p, premio: PREMIOS[i] }));
}

function temporadas_() {
  return filas_(temporadasHoja_(), 5)
    .map(f => ({ nombre: String(f.v[0]).trim(), tipo: String(f.v[1]).trim().toLowerCase(), desde: ymd_(f.v[2]), hasta: ymd_(f.v[3]), cuponesHasta: ymd_(f.v[4]) }))
    .filter(t => t.nombre && t.desde && t.hasta);
}
const temporadaActiva_ = (dia, ts) => (ts || temporadas_()).find(t => t.desde <= dia && dia <= t.hasta) || null;
// La activa, o si estamos entre temporadas, la próxima que empieza
function temporadaPara_(dia, ts) {
  ts = ts || temporadas_();
  return temporadaActiva_(dia, ts) || ts.filter(t => t.desde > dia).sort((a, b) => a.desde - b.desde)[0] || null;
}

/* ---------- Clientas, puntos y cupones ---------- */

function buscarClienta_(email) {
  const f = filas_(clientas_(), 7).find(f => email_(f.v[0]) === email);
  return f ? { fila: f.fila, email, nombre: String(f.v[1]), telefono: String(f.v[2]), instagram: String(f.v[3]), cumple: String(f.v[4]) } : null;
}

function movimientos_(ts) {
  ts = ts || temporadas_();
  return filas_(puntos_(), 6).filter(f => f.v[1] !== "").map(f => {
    const dia = ymd_(f.v[0]);
    const temp = String(f.v[2]).trim() || (temporadaPara_(dia, ts) || {}).nombre || "";
    return { fecha: dia, email: email_(f.v[1]), temporada: temp, motivo: String(f.v[3]).trim().toLowerCase(), puntos: Number(f.v[4]) || 0, detalle: String(f.v[5]) };
  });
}
const saldo_ = (email, temp, movs) => (movs || movimientos_()).filter(m => m.email === email && m.temporada === temp).reduce((a, m) => a + m.puntos, 0);

function agregarPuntos_(email, temp, motivo, puntos, detalle) {
  puntos_().appendRow([new Date(), email, temp, motivo, puntos, texto_(detalle)]);
  revisarNiveles_(email, temp);
  actualizarSaldo_(email);
}

function cuponesDe_(email) {
  return filas_(cupones_(), 8).filter(f => email_(f.v[1]) === email).map(f => ({
    fila: f.fila, codigo: String(f.v[0]), temporada: String(f.v[2]), premio: String(f.v[3]),
    vence: ymd_(f.v[5]), usado: String(f.v[6]), aviso: String(f.v[7]),
  }));
}

function codigoCupon_() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const hay = new Set(filas_(cupones_(), 1).map(f => String(f.v[0])));
  let c;
  do { c = "RNG-" + Array.from({ length: 6 }, () => letras[Math.floor(Math.random() * letras.length)]).join(""); } while (hay.has(c));
  return c;
}

// Si la clienta pasó un nivel en esta temporada y todavía no tiene ese cupón, se le crea y se le avisa
function revisarNiveles_(email, temp) {
  const t = temporadas_().find(t => t.nombre === temp);
  if (!t || !buscarClienta_(email)) return;
  const saldo = saldo_(email, temp);
  const tiene = new Set(cuponesDe_(email).filter(c => c.temporada === temp).map(c => c.premio));
  niveles_(valores_()).forEach(n => {
    if (saldo < n.puntos || tiene.has(n.premio)) return;
    const codigo = codigoCupon_();
    cupones_().appendRow([codigo, email, temp, n.premio, new Date(), textoFecha_(t.cuponesHasta), "", ""]);
    mail_(email, `¡Ganaste un cupón de ${n.premio} en RNG Club!`,
      `¡Hola! Llegaste a ${n.puntos} puntos en la temporada ${temp} y ganaste un cupón de ${n.premio}.\n\n` +
      `Tu código: ${codigo}\n` +
      `Vale para prendas de ${t.tipo}, hasta el ${textoFecha_(t.cuponesHasta)}. Es de un solo uso.\n\n` +
      `Para usarlo, entrá a la tienda con tu cuenta y elegilo en tu bolsa antes de pagar:\n${TIENDA_URL}\n\n` +
      `¡Gracias por ser parte de RNG Club!\nRNG Girls and Boys`);
  });
}

function actualizarSaldo_(email, ts, movs) {
  ts = ts || temporadas_();
  const c = buscarClienta_(email);
  if (!c) return;
  const t = temporadaPara_(hoy_(), ts);
  clientas_().getRange(c.fila, 7).setValue(t ? saldo_(email, t.nombre, movs) : 0);
}

/* ---------- Pedidos e historias ---------- */

function acreditarPedido_(fila) {
  const h = pedidos_();
  const v = h.getRange(fila, 1, 1, COLS_PEDIDOS.length).getValues()[0];
  if (String(v[9]).trim() !== "Entregado" || v[10] !== "") return;
  const email = email_(v[6]);
  if (!email || !buscarClienta_(email)) { h.getRange(fila, 11).setValue("Sin cuenta"); return; }
  const t = temporadaActiva_(ymd_(v[0]));
  if (!t) { h.getRange(fila, 11).setValue("0 (fuera de temporada)"); return; }
  const pts = Math.floor((Number(v[7]) || 0) / valores_().pesosPorPunto);
  h.getRange(fila, 11).setValue(pts);
  if (pts > 0) agregarPuntos_(email, t.nombre, "compra", pts, "Pedido del " + textoFecha_(ymd_(v[0])));
}

function procesarHistoria_(fila) {
  const h = historias_();
  const v = h.getRange(fila, 1, 1, 7).getValues()[0];
  if (v[5] !== true || v[6] !== "") return;
  const email = email_(v[1]);
  const t = temporadaActiva_(ymd_(v[0])) || temporadaActiva_(hoy_());
  let estado;
  if (!buscarClienta_(email)) estado = "No hay clienta con ese email";
  else if (!t) estado = "Fuera de temporada";
  else if (movimientos_().some(m => m.email === email && m.temporada === t.nombre && m.motivo === "historia")) estado = "Ya tenía la de esta temporada";
  else {
    const pts = valores_().historia;
    h.getRange(fila, 7).setValue("Aprobada: +" + pts);
    agregarPuntos_(email, t.nombre, "historia", pts, "Historia en Instagram");
    return;
  }
  h.getRange(fila, 7).setValue(estado);
}

/* ---------- Códigos de ingreso y sesiones ---------- */

function enviarCodigo_(email) {
  const cache = CacheService.getScriptCache();
  if (cache.get("espera:" + email)) return { ok: false, error: "Ya te mandamos un código. Esperá un minuto para pedir otro." };
  if (MailApp.getRemainingDailyQuota() < 5) return { ok: false, error: "No pudimos mandar el código ahora. Probá más tarde o escribinos por WhatsApp." };
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  cache.put("codigo:" + email, JSON.stringify({ h: sha_(codigo), n: 0 }), 600);
  cache.put("espera:" + email, "1", 60);
  mail_(email, `Tu código para entrar a RNG Club: ${codigo}`,
    `¡Hola! Tu código para entrar a tu cuenta de RNG Club es:\n\n${codigo}\n\nVence en 10 minutos. Si no lo pediste vos, ignorá este email.\n\nRNG Girls and Boys`);
  return { ok: true };
}

function comprobarCodigo_(email, codigo) {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get("codigo:" + email);
  if (!guardado) return "El código venció. Pedí uno nuevo.";
  const c = JSON.parse(guardado);
  if (c.n >= 5) { cache.remove("codigo:" + email); return "Probaste demasiadas veces. Pedí un código nuevo."; }
  if (sha_(String(codigo || "").trim()) !== c.h) {
    c.n++; cache.put("codigo:" + email, JSON.stringify(c), 600);
    return "El código no es correcto. Revisalo y probá de nuevo.";
  }
  cache.remove("codigo:" + email);
  return "";
}

function crearSesion_(email) {
  const token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  sesiones_().appendRow([sha_(token), email, String(sumarDias_(hoy_(), 180))]);
  return token;
}
function emailDeSesion_(token) {
  if (!token) return "";
  const h = sha_(String(token)), hoy = hoy_();
  const f = filas_(sesiones_(), 3).find(f => f.v[0] === h && Number(f.v[2]) >= hoy);
  if (!f) return "";
  // Si la usa, la sesión se renueva: solo vence después de 180 días sin entrar
  if (diasEntre_(hoy, Number(f.v[2])) < 170) sesiones_().getRange(f.fila, 3).setValue(String(sumarDias_(hoy, 180)));
  return email_(f.v[1]);
}

/* ---------- Lo que ve la clienta en "Mi cuenta" ---------- */

function cuenta_(email) {
  const c = buscarClienta_(email);
  const ts = temporadas_(), hoy = hoy_(), v = valores_();
  const t = temporadaPara_(hoy, ts);
  const movs = movimientos_(ts).filter(m => m.email === email);
  const tipoDe = nombre => (ts.find(x => x.nombre === nombre) || {}).tipo || "";
  const pendiente = t && filas_(historias_(), 7).some(f => email_(f.v[1]) === email && f.v[6] === "" && ymd_(f.v[0]) >= t.desde && ymd_(f.v[0]) <= t.hasta);
  return {
    nombre: c.nombre, email, telefono: c.telefono, instagram: c.instagram, cumple: c.cumple,
    temporada: t ? { nombre: t.nombre, tipo: t.tipo, desde: textoFecha_(t.desde), hasta: textoFecha_(t.hasta), activa: t.desde <= hoy } : null,
    puntos: t ? movs.filter(m => m.temporada === t.nombre).reduce((a, m) => a + m.puntos, 0) : 0,
    niveles: niveles_(v),
    tope: v.tope,
    historia: !t ? "" : movs.some(m => m.temporada === t.nombre && m.motivo === "historia") ? "aprobada" : pendiente ? "pendiente" : "",
    cupones: cuponesDe_(email).filter(x => !x.usado && x.vence >= hoy)
      .map(x => ({ codigo: x.codigo, premio: x.premio, temporada: x.temporada, tipo: tipoDe(x.temporada), vence: textoFecha_(x.vence) })),
    movimientos: movs.slice(-60).reverse().map(m => ({ fecha: textoFecha_(m.fecha), motivo: m.motivo, puntos: m.puntos, temporada: m.temporada })),
  };
}

function club_(d) {
  const email = email_(d.email);
  const emailOk = /^[^\s@=+]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;

  if (d.accion === "registrar") {
    if (!emailOk) return { ok: false, error: "Revisá el email." };
    const nombre = String(d.nombre || "").trim(), tel = String(d.telefono || "").replace(/[^\d]/g, ""), cumple = String(d.cumple || "");
    const m = cumple.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (nombre.length < 2) return { ok: false, error: "Escribí tu nombre." };
    if (tel.length < 8 || tel.length > 15) return { ok: false, error: "Revisá el teléfono (con código de área)." };
    if (!m || Number(m[1]) < 1920 || Number(m[2]) < 1 || Number(m[2]) > 12 || Number(m[3]) < 1 || Number(m[3]) > 31) return { ok: false, error: "Revisá la fecha de cumpleaños." };
    if (d.acepto !== true) return { ok: false, error: "Tenés que aceptar que guardemos tus datos para el club." };
    if (buscarClienta_(email)) return { ok: false, error: "Ese email ya tiene cuenta. Tocá “Ingresar”.", existe: true };
    const datos = { nombre: nombre.slice(0, 80), telefono: tel, instagram: String(d.instagram || "").trim().replace(/^@/, "").slice(0, 40), cumple: `${m[3]}/${m[2]}/${m[1]}` };
    CacheService.getScriptCache().put("registro:" + email, JSON.stringify(datos), 900);
    return enviarCodigo_(email);
  }

  if (d.accion === "codigo") {
    if (!emailOk) return { ok: false, error: "Revisá el email." };
    if (!buscarClienta_(email)) return { ok: false, error: "No encontramos una cuenta con ese email.", noExiste: true };
    return enviarCodigo_(email);
  }

  if (d.accion === "verificar") {
    if (!emailOk) return { ok: false, error: "Revisá el email." };
    const error = comprobarCodigo_(email, d.codigo);
    if (error) return { ok: false, error };
    if (!buscarClienta_(email)) {
      const reg = CacheService.getScriptCache().get("registro:" + email);
      if (!reg) return { ok: false, error: "Se venció el registro. Volvé a completar tus datos." };
      const r = JSON.parse(reg);
      clientas_().appendRow([email, texto_(r.nombre), r.telefono, texto_(r.instagram), r.cumple, new Date(), 0]);
      const t = temporadaPara_(hoy_());
      if (t) agregarPuntos_(email, t.nombre, "bienvenida", valores_().bienvenida, "Por sumarte al club");
    }
    return { ok: true, token: crearSesion_(email), cuenta: cuenta_(email) };
  }

  // De acá para abajo hace falta estar adentro de la cuenta
  const yo = emailDeSesion_(d.token);
  if (!yo || !buscarClienta_(yo)) return { ok: false, error: "Tu sesión venció. Volvé a ingresar.", salir: true };

  if (d.accion === "cuenta") return { ok: true, cuenta: cuenta_(yo) };

  if (d.accion === "historia") {
    const t = temporadaActiva_(hoy_());
    if (!t) return { ok: false, error: "Los puntos por historia se piden durante la temporada." };
    const c = cuenta_(yo);
    if (c.historia === "aprobada") return { ok: false, error: "Ya sumaste los puntos de historia de esta temporada." };
    if (c.historia === "pendiente") return { ok: false, error: "Ya lo pediste: lo estamos revisando." };
    const yoC = buscarClienta_(yo);
    historias_().appendRow([new Date(), yo, texto_(yoC.nombre), texto_(yoC.instagram), texto_(String(d.comentario || "").slice(0, 300)), false, ""]);
    return { ok: true, cuenta: cuenta_(yo) };
  }

  if (d.accion === "salir") {
    const h = sha_(String(d.token));
    const f = filas_(sesiones_(), 1).find(f => f.v[0] === h);
    if (f) sesiones_().deleteRow(f.fila);
    return { ok: true };
  }
  return { ok: false, error: "Acción desconocida." };
}

/* ---------- Lo que llama la tienda ---------- */

/* La tienda pregunta cuánto stock hay (y suma las prendas nuevas a la hoja), o los datos del club */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.club) {
    const v = valores_(), hoy = hoy_(), t = temporadaPara_(hoy);
    return responder_({ ok: true, pesosPorPunto: v.pesosPorPunto, niveles: niveles_(v), cumple: v.cumple, historia: v.historia, bienvenida: v.bienvenida, tope: v.tope,
      temporada: t ? { nombre: t.nombre, tipo: t.tipo, desde: textoFecha_(t.desde), hasta: textoFecha_(t.hasta), activa: t.desde <= hoy } : null });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hay = new Set(leer_().map(f => clave_(f.id, f.talle)));
    const prendas = JSON.parse(p.prendas || "[]");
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

function leer_() {
  const h = stock_();
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, 4).getValues()
    .map((f, i) => ({ fila: i + 2, prenda: f[0], talle: String(f[1]), cant: f[2], id: String(f[3]) }));
}

/* La tienda manda un pedido (se descuenta y se anota) o una acción del club */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.accion) return responder_(club_(d));

    const porClave = {};
    leer_().forEach(f => { porClave[clave_(f.id, f.talle)] = f; });
    const h = stock_();
    const notas = [];
    (d.items || []).slice(0, 50).forEach(i => {
      const f = porClave[clave_(i.id, i.talle)];
      if (!f || f.cant === "") return;              // sin control de stock
      const actual = Math.max(0, Number(f.cant) || 0);
      const cant = Math.max(0, Math.floor(Number(i.cant) || 0));
      if (cant > actual) notas.push("Revisar: no alcanzaba el stock de " + f.prenda + " talle " + f.talle);
      f.cant = Math.max(0, actual - cant);
      h.getRange(f.fila, 3).setValue(f.cant);
    });

    // Club: quién compró y si usó un cupón
    const email = emailDeSesion_(d.token);
    const cupon = String(d.cupon || "").trim();
    if (cupon) {
      const c = email && cuponesDe_(email).find(c => c.codigo === cupon);
      if (!c) notas.push("Cupón " + cupon + " NO válido: no es de esta clienta");
      else if (c.usado) notas.push("Cupón " + cupon + " NO válido: ya se había usado");
      else if (c.vence < hoy_()) notas.push("Cupón " + cupon + " NO válido: estaba vencido");
      else cupones_().getRange(c.fila, 7).setValue("Pedido del " + textoFecha_(hoy_()));
    }
    pedidos_().appendRow([
      new Date(), texto_(d.nombre), texto_(d.detalle), texto_(d.total), texto_(d.entrega), notas.join(". "),
      email, email ? Math.max(0, Math.floor(Number(d.totalRopa) || 0)) : "", texto_(cupon), "Pendiente", "",
    ]);
    return responder_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Tareas automáticas ---------- */

// Cuando se edita la planilla a mano
function alEditar(e) {
  if (!e || !e.range) return;
  const r = e.range, nombre = r.getSheet().getName();
  const filas = []; for (let f = Math.max(2, r.getRow()); f <= r.getLastRow(); f++) filas.push(f);
  const tocaCol = c => r.getColumn() <= c && c <= r.getLastColumn();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (nombre === HOJA_PEDIDOS && tocaCol(10)) filas.forEach(acreditarPedido_);
    if (nombre === HOJA_HISTORIAS && tocaCol(6)) filas.forEach(procesarHistoria_);
    if (nombre === HOJA_PUNTOS) {
      const ts = temporadas_();
      const movs = movimientos_(ts);
      const vistos = new Set();
      filas.forEach(f => {
        const v = puntos_().getRange(f, 1, 1, 3).getValues()[0];
        const email = email_(v[1]);
        if (!email) return;
        const temp = String(v[2]).trim() || (temporadaPara_(ymd_(v[0]) || hoy_(), ts) || {}).nombre;
        if (!temp || vistos.has(email + temp)) return;
        vistos.add(email + temp);
        revisarNiveles_(email, temp);
        actualizarSaldo_(email, ts, movs);
      });
    }
  } finally {
    lock.releaseLock();
  }
}

// Una vez por día: cumpleaños, avisos de vencimiento y lo que haya quedado pendiente
function diario() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ts = temporadas_(), hoy = hoy_(), v = valores_();
    const t = temporadaActiva_(hoy, ts);
    const mes = Math.floor(hoy / 100) % 100;
    const clientas = filas_(clientas_(), 7).map(f => ({ email: email_(f.v[0]), cumple: String(f.v[4]) })).filter(c => c.email);

    // Cumpleaños: en el mes del cumple, una vez por temporada
    if (t) {
      const yaTienen = new Set(movimientos_(ts).filter(m => m.temporada === t.nombre && m.motivo === "cumple").map(m => m.email));
      clientas.forEach(c => {
        const m = c.cumple.match(/^\d{1,2}\/(\d{1,2})\//);
        if (m && Number(m[1]) === mes && !yaTienen.has(c.email)) agregarPuntos_(c.email, t.nombre, "cumple", v.cumple, "¡Feliz cumple!");
      });
    }

    // Pedidos entregados o historias aprobadas que hayan quedado sin procesar
    filas_(pedidos_(), COLS_PEDIDOS.length).forEach(f => { if (String(f.v[9]).trim() === "Entregado" && f.v[10] === "") acreditarPedido_(f.fila); });
    filas_(historias_(), 7).forEach(f => { if (f.v[5] === true && f.v[6] === "") procesarHistoria_(f.fila); });

    // Niveles y saldos al día
    const movs = movimientos_(ts);
    if (t) new Set(movs.filter(m => m.temporada === t.nombre).map(m => m.email)).forEach(e => revisarNiveles_(e, t.nombre));
    const movsAhora = movimientos_(ts);
    clientas.forEach(c => actualizarSaldo_(c.email, ts, movsAhora));

    // Aviso 7 días antes de que venza un cupón
    filas_(cupones_(), 8).forEach(f => {
      const vence = ymd_(f.v[5]);
      if (f.v[6] !== "" || f.v[7] !== "" || !vence) return;
      const faltan = diasEntre_(hoy, vence);
      if (faltan < 0 || faltan > 7) return;
      mail_(email_(f.v[1]), `Tu cupón de ${f.v[3]} de RNG Club vence pronto`,
        `¡Hola! Te recordamos que tu cupón de ${f.v[3]} (código ${f.v[0]}) vence el ${textoFecha_(vence)}.\n\n` +
        `Usalo entrando a la tienda con tu cuenta y eligiéndolo en tu bolsa antes de pagar:\n${TIENDA_URL}\n\nRNG Girls and Boys`);
      cupones_().getRange(f.fila, 8).setValue("Enviado el " + textoFecha_(hoy));
    });

    // Sesiones vencidas
    const s = sesiones_();
    filas_(s, 3).filter(f => Number(f.v[2]) < hoy).reverse().forEach(f => s.deleteRow(f.fila));
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Puesta en marcha (ejecutar a mano una vez) ---------- */

function configurarClub() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  stock_();
  const p = pedidos_();
  p.getRange("J2:J").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS_PEDIDO, true).build());
  clientas_(); puntos_(); cupones_();
  historias_().getRange("F2:F").setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());

  const val = valoresHoja_();
  if (val.getLastRow() < 2) val.getRange(2, 1, VALORES_INICIALES.length, 3).setValues(VALORES_INICIALES);
  const tem = temporadasHoja_();
  if (tem.getLastRow() < 2) tem.getRange(2, 1, TEMPORADAS_INICIALES.length, 5).setValues(TEMPORADAS_INICIALES);
  sesiones_().hideSheet();

  // Tareas automáticas (se borran las viejas para no duplicarlas)
  ScriptApp.getProjectTriggers()
    .filter(t => ["alEditar", "diario"].includes(t.getHandlerFunction()))
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("alEditar").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("diario").timeBased().everyDays(1).atHour(9).create();

  MailApp.getRemainingDailyQuota();   // para que Google pida el permiso de mandar emails
  console.log("RNG Club listo.");
}
