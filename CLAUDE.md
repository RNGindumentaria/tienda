# Tienda RNG Indumentaria

Tienda online de **RNG Indumentaria — Boys and Girls** (Instagram: @rng_girlsandboys). Ropa juvenil de diseño propio, local en Lomas de Zamora y envíos a todo el país.

La dueña/el dueño del negocio no es técnico: pide los cambios con sus palabras, en español rioplatense. Respondé en ese mismo idioma, en términos simples, sin jerga de programación.

## Cómo está armada

- Todo está en un solo archivo: `index.html` (HTML, CSS y JavaScript juntos, sin build ni dependencias).
- Los datos editables están juntos al principio del `<script>`, bajo el comentario `DATOS DE LA TIENDA`:
  - `TIENDA`: WhatsApp, dirección, horarios, alias, CBU/CVU, titular y banco.
  - `PRODUCTOS`: una línea por prenda con `id`, `nombre`, `tipo` (define los filtros), `precio` (número en pesos, sin puntos), `talles`, `color` (fondo mientras no hay foto), `foto` (ruta, ej. `fotos/jean.jpg`; vacío = recuadro "Foto pendiente") y `sello` opcional (ej. "Nuevo").
- Las fotos van en una carpeta `fotos/` en la raíz del proyecto.

## Cómo se vende

Carrito → la clienta escribe su nombre y elige envío o retiro → "Ir a pagar" muestra el total, el alias y el CBU con botones para copiar → "Ya transferí, enviar comprobante" abre WhatsApp con el pedido ya escrito, y ella adjunta la captura del comprobante. No hay pasarela de pago.

## Cómo hacer un cambio

0. Traé primero lo último de GitHub (`git pull`): se hacen cambios desde varios dispositivos (compu y celular).
1. Editá `index.html` (casi siempre `PRODUCTOS` o `TIENDA`).
2. Revisá que el JavaScript siga siendo válido: una coma o unas comillas de más rompen toda la tienda.
3. Guardá el cambio en `main` con un mensaje en español que diga qué cambió, y subilo a GitHub.
4. Contale el cambio en una o dos líneas.

Al agregar una prenda, usá un `id` nuevo y único. Para sacar un talle agotado, borralo de `talles`.

## Diseño (aprobado; no cambiar salvo que lo pidan)

- Elemento principal: el sol de rayos rojos y blancos del logo, girando en la portada.
- Colores: rojo `#D3312B`, blanco `#FBFBFD`, denim `#3D5A8C`, lila `#B8A4E3`, tinta `#17213A`.
- Tipografías: Bagel Fat One (títulos) y Figtree (texto), desde Google Fonts.

## Estado (diciembre 2026)

- Repositorio: https://github.com/RNGindumentaria/tienda
- **GitHub Pages todavía no está activado.** Se publica cuando estén los datos que faltan. La dirección va a ser https://rngindumentaria.github.io/tienda
- Faltan: precios y talles reales (los 6 productos actuales son de ejemplo, sacados de las publicaciones de Instagram), fotos y horarios del local.
- Opción a futuro: pasar los productos a una planilla de Google Sheets si los precios se cambian muy seguido.
