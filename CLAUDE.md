# Tienda RNG Indumentaria

Tienda online de **RNG Indumentaria — Girls and Boys** (Instagram: @rng_girlsandboys). Ropa juvenil de diseño propio, local en Lomas de Zamora y envíos a todo el país.

La dueña/el dueño del negocio no es técnico: pide los cambios con sus palabras, en español rioplatense. Respondé en ese mismo idioma, en términos simples, sin jerga de programación.

## Cómo está armada

- Todo está en un solo archivo: `index.html` (HTML, CSS y JavaScript juntos, sin build ni dependencias).
- Los datos editables están juntos al principio del `<script>`, bajo el comentario `DATOS DE LA TIENDA`:
  - `TIENDA`: WhatsApp, dirección, horarios, alias, CBU/CVU, titular, banco, `envioGratisDesde` (120000: la bolsa muestra "¡Tu envío es gratis!" o "Te faltan $X"), `tarjeta` (false hasta tener las claves de Payway; en true cambia los textos de pago), `coleccion` (nombre de la colección actual, para el banner "Conocé la colección ..."), `portada` (foto de fondo opcional de ese banner) y `planilla` (dirección `/exec` de la planilla de stock).
  - `PRODUCTOS`: una línea por prenda con `id`, `nombre`, `tipo` (define los filtros), `precio` (número en pesos, sin puntos), `talles`, `color` (puntito con el color de la prenda; elegilo vos mirando la foto que manden, sin preguntar. Si una prenda viene en varios colores, avisan ellos), `foto` (ruta, ej. `fotos/jean.jpg`; vacío = recuadro "Foto pendiente"), `sello` opcional (ej. "Nuevo"), `genero` ("nena" = sale solo en GIRLS, "varon" = solo en BOYS, "unisex" = en las dos; se carga una sola vez) y `temporada` ("invierno" o "verano": los cupones del club valen solo en prendas de su temporada).
  - `GUIA_TALLES`: medidas en cm por tipo de prenda y talle, para la sección "Guía de talles". **Por ahora son de muestra**: la dueña/el dueño va a pasar las reales.
- Textos fijos en el HTML: "Cambios y devoluciones" (cambios en 15 días, sin uso y con etiqueta; envío del cambio a cargo de quien compró; ofertas/liquidación solo por otras en oferta), "Botón de arrepentimiento" (10 días, por ley; abre WhatsApp) y "Preguntas frecuentes".
- Por ley (Ley 24.240, art. 34), si la clienta se arrepiente, el envío de vuelta lo paga la tienda: no poner que lo paga quien compró.
- Las fotos van en una carpeta `fotos/` en la raíz del proyecto.

## Stock (planilla de Google)

- Las cantidades NO están en `index.html`: están en la planilla "Stock RNG" de la cuenta de Google del negocio (hoja **Stock**: Prenda, Talle, Cantidad, id). Cantidad vacía = no se controla; 0 = agotado (el talle se esconde; sin talles, se esconde la prenda).
- El código de la planilla está en `planilla-stock.gs` (pegado en Extensiones > Apps Script, publicado como aplicación web).
- Al tocar "Ya transferí" se descuenta solo y se anota en la hoja **Pedidos**. Se confía en la clienta: si no pagó, la dueña/el dueño sube la cantidad a mano.
- **Al agregar una prenda o un talle**, después de editar `PRODUCTOS` consultá la planilla (GET a la dirección `/exec` con `?prendas=` + JSON de `[{id, nombre, talles}]`, como hace `cargarStock()`) para que las filas aparezcan enseguida, y avisale que complete la columna Cantidad.
- Si se cambia `planilla-stock.gs`, hay que volver a implementarlo en Apps Script (Implementar > Administrar implementaciones > editar > Nueva versión) para que la dirección siga siendo la misma.

## RNG Club (puntos online)

- Reglas pedidas: documento "RNG Club online: sistema de puntos" (1 punto cada $1.000 de ropa sin envío; cumple 40; historia 40; bienvenida 10; niveles 80/160/240 = envío gratis / 10% / 20%; temporadas invierno 1/3–31/8 y verano 1/9–fin de febrero; puntos a cero al cerrar; cupones hasta 30 días después, solo en prendas de esa temporada). Arranca el 1/3/2027: antes se pueden registrar y suman solo la bienvenida. El tope de descuento todavía no está definido (vacío = sin tope).
- Todo el club vive en la misma planilla y en `planilla-stock.gs`: hojas Club Clientas, Club Puntos, Club Cupones, Club Historias, Club Valores (los números, editables) y Club Temporadas (fechas). La planilla es el panel de administración: ajustes a mano = fila nueva en Club Puntos; historias = tildar "Aprobar"; puntos de compra = poner "Entregado" en la columna Estado de Pedidos.
- Ingreso sin contraseña: código de 6 números por email (lo manda la cuenta de Google dueña de la planilla). Sesión de 180 días, se renueva al usarla.
- Tareas automáticas (las crea `configurarClub`): `alEditar` al editar la planilla y `diario` a las 9 (cumpleaños, avisos de vencimiento 7 días antes, pendientes).
- La página muestra el club solo si la planilla responde a `?club=1` con los niveles: hasta que se pegue el código nuevo, queda escondido.
- El descuento se calcula en la página; los puntos se suman sobre lo pagado (columna "Total ropa pagado"). La dueña/el dueño confirma con el comprobante antes de poner "Entregado".

## Tienda: GIRLS y BOYS

- Solo dos secciones (pestañas GIRLS / BOYS). Adentro, filtros por tipo en este orden; los que no tienen prendas no se muestran:
  - GIRLS: Remeras, Musculosas, Buzos, Camperas, Jeans, Pantalones, Shorts, Polleras, Vestidos, Calzas, Accesorios.
  - BOYS: Remeras, Musculosas, Buzos, Camperas, Jeans, Pantalones, Joggings, Shorts, Accesorios.
- Usá esos nombres exactos en `tipo`. Un tipo que no esté en la lista igual se muestra, al final.

## Pagos y envíos

- Hoy: transferencia en la web; efectivo solo en el local, con 15% OFF.
- Pendiente: tarjeta de crédito/débito con Payway. Empezar con las claves de prueba (sandbox) cuando las pasen. La clave privada NO puede ir en `index.html` (es pública): el cobro tiene que pasar por la planilla (`planilla-stock.gs`).
- Envío gratis desde $120.000 (sobre lo que se paga, con descuento incluido). El cupón de envío gratis del club es para compras menores; si la compra ya llega, no se puede elegir.
- Falta definir con qué empresa se envía y cómo se calcula el costo (completar "¿Hacen envíos?").

## Cómo se vende

Bolsa → la clienta escribe su nombre y elige envío o retiro → "Ir a pagar" muestra el total, el alias y el CBU con botones para copiar → "Ya transferí, enviar comprobante" abre WhatsApp con el pedido ya escrito, y ella adjunta la captura del comprobante. No hay pasarela de pago.

## Cómo hacer un cambio

0. Traé primero lo último de GitHub (`git pull`): se hacen cambios desde varios dispositivos (compu y celular).
1. Editá `index.html` (casi siempre `PRODUCTOS` o `TIENDA`).
2. Revisá que el JavaScript siga siendo válido: una coma o unas comillas de más rompen toda la tienda.
3. Guardá el cambio en `main` con un mensaje en español que diga qué cambió, y subilo a GitHub.
4. Contale el cambio en una o dos líneas.

Al agregar una prenda, usá un `id` nuevo y único. Para sacar un talle agotado, borralo de `talles`.

## Diseño (no cambiar salvo que lo pidan)

- Arriba de todo hay un carrusel de banners que pasa solo (pedido con un video de referencia): 1) el video del club `video/club-invierno.mp4` (se ve una vez y queda en "¡Sumate!"; tocándolo lleva a #club), 2) "Conocé la colección …" con botón a #tienda. El mismo video está también arriba de la sección del club, de borde a borde y sin recortes. Cuando cambie la temporada, reemplazar el video por el que manden.

- Referencia pedida: la distribución de 47street.com.ar (cinta negra de avisos, logo centrado, portada a todo el ancho, filtros rectangulares, grilla de fotos grandes casi pegadas).
- Colores neutros: negro `#1C1B19`, blanco, hueso `#F3EFE9`, arena `#E3DBCF`, piedra `#8B8479`. Sin rojo/lila/denim.
- Tipografía: Archivo (Google Fonts); títulos y logo en ancho expandido (`font-stretch: 125%`).
- Logo: óvalo con la "R" en negro, "RNG" y "GIRLS AND BOYS" abajo. Archivos en `logo/` (fondo transparente, sacados de una imagen chica de 332x211): `logo-rng.png` (barra de arriba, sin la leyenda), `logo-completo.png` (pie de página), `emblema.png` (solo el óvalo) y `favicon.png` (pestaña del navegador). Si la dueña/el dueño consigue el logo en mejor calidad (ideal SVG o PNG grande), reemplazarlos.

## Estado (diciembre 2026)

- Repositorio: https://github.com/RNGindumentaria/tienda
- Publicada con GitHub Pages en https://rngindumentaria.github.io/tienda/ (se actualiza sola uno o dos minutos después de cada cambio en `main`).
- Faltan: precios y talles reales (los 6 productos actuales son de ejemplo, sacados de las publicaciones de Instagram) y fotos.
- Opción a futuro: pasar también precios y prendas a la planilla si se cambian muy seguido.
