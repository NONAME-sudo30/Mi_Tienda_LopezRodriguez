// =====================================================
// El rincón de Luismi · Parte 2 · datos desde catalogo.json
// + filtro de precio + ruleta de descuentos
// =====================================================

// ---------- DATOS (variables globales) ----------
let categorias = [];          // [{id, nombre}]
let productos = [];           // [{id, nombre, descripcion, precio, stock, categoria_id}]
let catalogoCargado = false;
let categoriaActiva = 0;      // 0 = "Todos"
let textoBusqueda = "";
let precioMin = null;         // null = sin límite
let precioMax = null;         // null = sin límite
let productoAmpliado = 0;     // id del producto que se ve en grande
let clientes = [];           // [{id, nombre, email}]
let clienteActual = 0;        // id del cliente elegido (0 = ninguno)

// Un carrito por cliente, solo en memoria (en la Parte 3 irá a la base de datos).
// Cada línea: {producto_id, cantidad}. Empiezan igual que en DATOS.SQL.
const carritos = {
  1: [{ producto_id: 1, cantidad: 2 }, { producto_id: 7, cantidad: 1 }],
  2: [{ producto_id: 4, cantidad: 3 }, { producto_id: 10, cantidad: 1 }]
};

// Un icono para cada categoría (si no existe, se usa la bolsa)
const iconos = { "ropa": "👕", "calzado": "👟", "electrónica": "🎧", "libros": "📚" };

// ---------- RULETA (datos) ----------
const premios = [
  { texto: "5%",      descuento: 5,  color: "#ff6b6b" },
  { texto: "Casi...", descuento: 0,  color: "#868e96" },
  { texto: "10%",     descuento: 10, color: "#fcc419" },
  { texto: "15%",     descuento: 15, color: "#51cf66" },
  { texto: "Casi...", descuento: 0,  color: "#868e96" },
  { texto: "20%",     descuento: 20, color: "#339af0" }
];
const descuentos = {};        // {idCliente: porcentaje de descuento}
const ruletaUsada = {};       // {idCliente: true} una tirada por cliente
let rotacionRuleta = 0;       // grados acumulados para que siempre gire hacia delante
let ruletaGirando = false;

// ---------- UTILIDADES ----------

// 19.9 -> "19,90 €"
function formatoEuro(numero) {
  return numero.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

// Evita que un texto con < o > rompa el HTML
function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function carritoActual() {
  if (!carritos[clienteActual]) {
    carritos[clienteActual] = [];
  }
  return carritos[clienteActual];
}

function buscarProducto(id) {
  return productos.find(p => p.id === id);
}

function buscarCategoria(id) {
  return categorias.find(c => c.id === id);
}

function iconoDe(idCategoria) {
  const categoria = buscarCategoria(idCategoria);
  return (categoria && iconos[categoria.nombre.toLowerCase()]) || "🛍️";
}

// Un input vacío es "" -> lo convertimos en null (sin límite)
function leerPrecio(input) {
  const valor = input.value.trim();
  return valor === "" ? null : Number(valor);
}

// ---------- AVISOS ----------

// Si dura 0 segundos es un aviso fijo (errores); si no, flota y desaparece solo.
function mostrarAviso(clave, texto, tipo = "danger", segundos = 0) {
  quitarAviso(clave);
  const aviso = document.createElement("div");
  aviso.className = `alert alert-${tipo} py-2 shadow-sm`;
  aviso.dataset.clave = clave;
  aviso.textContent = texto;
  const zona = segundos > 0 ? "avisosFlotantes" : "avisos";
  document.getElementById(zona).appendChild(aviso);
  if (segundos > 0) {
    setTimeout(() => quitarAviso(clave), segundos * 1000);
  }
}

function quitarAviso(clave) {
  const aviso = document.querySelector(`[data-clave="${clave}"]`);
  if (aviso) {
    aviso.remove();
  }
}

// ---------- CARGA DE DATOS ----------

// Lee un JSON. Lanza error si el fichero no existe (404) o está roto.
async function cargarJSON(ruta) {
  const respuesta = await fetch(ruta);
  if (!respuesta.ok) {
    throw new Error(`Error ${respuesta.status} al leer ${ruta}`);
  }
  return await respuesta.json();   // si el JSON está roto, lanza SyntaxError
}

async function cargarCatalogo() {
  try {
    const datos = await cargarJSON("catalogo.json");
    if (!Array.isArray(datos.categorias) || !Array.isArray(datos.productos)) {
      throw new Error("El catálogo no tiene el formato esperado");
    }
    categorias = datos.categorias;
    productos = datos.productos;
    catalogoCargado = true;
    quitarAviso("catalogo");
  } catch (error) {
    console.error("Catálogo:", error.message);
    categorias = [];
    productos = [];
    catalogoCargado = false;
    mostrarAviso("catalogo", "No se ha podido cargar el catálogo.");
  }
}

// Cada carga tiene su propio try/catch: si falla una, la otra sigue.
async function cargarClientes() {
  try {
    const datos = await cargarJSON("clientes.json");
    if (!Array.isArray(datos) || datos.length === 0) {
      throw new Error("No hay clientes");
    }
    clientes = datos;
    clienteActual = clientes[0].id;   // por defecto, el primero
    quitarAviso("clientes");
  } catch (error) {
    console.error("Clientes:", error.message);
    clientes = [];
    clienteActual = 0;
    mostrarAviso("clientes", "No se ha podido cargar la lista de clientes.");
  }
}

// ---------- FILTRO ----------

// Productos que se ven según la categoría, el texto del buscador y el rango de precio
function productosVisibles() {
  return productos.filter(p => {
    // Number() por si en el JSON el id viniera como texto ("2")
    const encajaCategoria = categoriaActiva === 0 || Number(p.categoria_id) === categoriaActiva;
    const texto = `${p.nombre} ${p.descripcion || ""}`.toLowerCase();
    const encajaTexto = texto.includes(textoBusqueda);
    const encajaMin = precioMin === null || p.precio >= precioMin;
    const encajaMax = precioMax === null || p.precio <= precioMax;
    return encajaCategoria && encajaTexto && encajaMin && encajaMax;
  });
}

// ---------- PINTAR LA PÁGINA ----------

function pintarClientes() {
  const selector = document.getElementById("selectorCliente");
  if (clientes.length === 0) {
    selector.innerHTML = "<option>Sin clientes</option>";
    selector.disabled = true;
    return;
  }
  selector.disabled = false;
  selector.innerHTML = clientes
    .map(c => `<option value="${c.id}">${escapar(c.nombre)}</option>`)
    .join("");
  selector.value = clienteActual;
}

function pintarCategorias() {
  const contenedor = document.getElementById("categorias");
  if (!catalogoCargado) {
    contenedor.innerHTML = "";
    return;
  }
  const botones = [{ id: 0, nombre: "Todos" }, ...categorias];
  contenedor.innerHTML = botones
    .map(c => {
      const cuantos = c.id === 0
        ? productos.length
        : productos.filter(p => Number(p.categoria_id) === c.id).length;
      const activa = c.id === categoriaActiva ? "activa" : "";
      return `
        <button class="categoria ${activa}" data-id="${c.id}">
          <span>${escapar(c.nombre)}</span>
          <span class="cuenta">${cuantos}</span>
        </button>`;
    })
    .join("");
}

function pintarProductos() {
  actualizarInsigniaFiltros();
  const contenedor = document.getElementById("productos");
  const titulo = document.getElementById("tituloListado");
  const contador = document.getElementById("numProductos");

  if (!catalogoCargado) {
    contenedor.innerHTML = "";
    contador.textContent = "";
    return;
  }

  // Título según la categoría activa
  const categoria = buscarCategoria(categoriaActiva);
  titulo.textContent = categoria ? categoria.nombre : "Todos los productos";

  const visibles = productosVisibles();
  contador.textContent = visibles.length === 1 ? "1 producto" : `${visibles.length} productos`;

  if (visibles.length === 0) {
    contenedor.innerHTML = '<p class="text-muted">No hay productos.</p>';
    return;
  }

  contenedor.innerHTML = visibles
    .map(p => {
      const agotado = p.stock === 0;
      const categoriaProducto = buscarCategoria(Number(p.categoria_id));
      return `
        <div class="col-6 col-md-4 col-lg-3">
          <article class="producto cat-${p.categoria_id} ${agotado ? "agotado" : ""}">
            ${agotado ? '<span class="etiqueta-agotado">Agotado</span>' : ""}
            <div class="producto-imagen" data-ver="${p.id}" title="Ver imagen completa">
              <!-- Foto del producto: img/<id>.jpg. Si no existe, se muestra el icono -->
              <img src="img/${p.id}.jpg" alt="${escapar(p.nombre)}" loading="lazy"
                   onerror="this.replaceWith(document.createTextNode('${iconoDe(Number(p.categoria_id))}'))">
            </div>
            <div class="producto-cuerpo">
              <span class="producto-categoria">${categoriaProducto ? escapar(categoriaProducto.nombre) : ""}</span>
              <h3 class="producto-nombre">${escapar(p.nombre)}</h3>
              <p class="producto-descripcion">${escapar(p.descripcion || "")}</p>
              <div class="d-flex justify-content-between align-items-center">
                <span class="precio">${formatoEuro(p.precio)}</span>
                <button class="btn btn-tienda btn-sm px-3" data-id="${p.id}" ${agotado ? "disabled" : ""}>
                  Añadir
                </button>
              </div>
            </div>
          </article>
        </div>`;
    })
    .join("");
}

function pintarCarrito() {
  // Solo se pintan las líneas cuyo producto existe en el catálogo
  const lineas = carritoActual().filter(l => buscarProducto(l.producto_id));
  const contenedor = document.getElementById("lineasCarrito");

  if (lineas.length === 0) {
    contenedor.innerHTML = '<p class="text-muted">Tu carrito está vacío</p>';
  } else {
    contenedor.innerHTML = lineas
      .map(l => {
        const p = buscarProducto(l.producto_id);
        return `
          <div class="d-flex align-items-center gap-2 py-3 border-bottom">
            <div class="flex-grow-1">
              <div class="fw-semibold">${escapar(p.nombre)}</div>
              <div class="text-muted small mb-2">${formatoEuro(p.precio)} / ud.</div>
              <div class="d-flex align-items-center gap-1">
                <button class="btn btn-outline-secondary btn-sm" data-accion="restar" data-id="${p.id}">−</button>
                <span class="cantidad">${l.cantidad}</span>
                <button class="btn btn-outline-secondary btn-sm" data-accion="sumar" data-id="${p.id}">+</button>
              </div>
            </div>
            <span class="fw-bold">${formatoEuro(p.precio * l.cantidad)}</span>
            <button class="btn btn-outline-danger btn-sm" data-accion="quitar" data-id="${p.id}" aria-label="Quitar">×</button>
          </div>`;
      })
      .join("");
  }

  // Subtotal, descuento de la ruleta, total y contador (reduce suma todas las líneas)
  const subtotal = lineas.reduce((suma, l) => suma + buscarProducto(l.producto_id).precio * l.cantidad, 0);
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  const porcentaje = descuentos[clienteActual] || 0;
  const importeDescuento = subtotal * porcentaje / 100;

  document.getElementById("lineaDescuento").classList.toggle("d-none", porcentaje === 0 || lineas.length === 0);
  document.getElementById("porcentajeDescuento").textContent = porcentaje;
  document.getElementById("importeDescuento").textContent = "−" + formatoEuro(importeDescuento);
  document.getElementById("totalCarrito").textContent = formatoEuro(subtotal - importeDescuento);
  document.getElementById("contadorCarrito").textContent = unidades;
  document.getElementById("botonComprar").disabled = lineas.length === 0;
}

// Dibuja la ruleta como un SVG (sectores + textos).
// Los estilos van aquí mismo, así que no depende de estilos.css.
function pintarRuleta() {
  const ruleta = document.getElementById("ruleta");
  const contenedor = ruleta.parentElement;
  const grados = 360 / premios.length;
  const radio = 96;

  // Contenedor con tamaño fijo y el puntero arriba
  contenedor.style.position = "relative";
  contenedor.style.width = "260px";
  contenedor.style.height = "260px";
  contenedor.style.margin = "20px auto 0";
  const puntero = contenedor.querySelector(".ruleta-puntero");
  if (puntero) {
    puntero.style.cssText = "position:absolute; top:-18px; left:50%; transform:translateX(-50%); " +
      "font-size:2rem; line-height:1; color:#dc3545; z-index:2;";
  }

  // El div que gira
  ruleta.style.cssText = "width:100%; height:100%; transition: transform 4s cubic-bezier(.17,.67,.12,.99);";
  ruleta.style.transform = `rotate(${rotacionRuleta}deg)`;

  // Punto de la circunferencia a un ángulo (0° = arriba, sentido horario)
  const punto = (angulo, r) => {
    const rad = angulo * Math.PI / 180;
    return `${(r * Math.sin(rad)).toFixed(2)} ${(-r * Math.cos(rad)).toFixed(2)}`;
  };

  const sectores = premios.map((p, i) => {
    const inicio = i * grados;
    const fin = (i + 1) * grados;
    const medio = inicio + grados / 2;
    return `
      <path d="M0 0 L${punto(inicio, radio)} A${radio} ${radio} 0 0 1 ${punto(fin, radio)} Z"
            fill="${p.color}" stroke="#fff" stroke-width="1.5"/>
      <text transform="rotate(${medio}) translate(0 -62)" text-anchor="middle"
            dominant-baseline="middle" fill="#fff" font-size="15" font-weight="800"
            style="paint-order:stroke; stroke:rgba(0,0,0,.35); stroke-width:2px">${escapar(p.texto)}</text>`;
  }).join("");

  ruleta.innerHTML = `
    <svg viewBox="-100 -100 200 200" width="100%" height="100%" style="display:block">
      <circle r="99" fill="#343a40"/>
      ${sectores}
      <circle r="9" fill="#fff" stroke="#343a40" stroke-width="3"/>
    </svg>`;
}

// Mensaje y botón de la ruleta según el cliente elegido
function actualizarEstadoRuleta() {
  const mensaje = document.getElementById("mensajeRuleta");
  const boton = document.getElementById("botonGirar");
  if (ruletaGirando) {
    return;
  }
  if (ruletaUsada[clienteActual]) {
    const porcentaje = descuentos[clienteActual] || 0;
    mensaje.textContent = porcentaje > 0
      ? `Este cliente ya ganó un ${porcentaje}% de descuento.`
      : "Este cliente ya usó su tirada.";
    boton.disabled = true;
  } else {
    mensaje.textContent = "";
    boton.disabled = clienteActual === 0;
  }
}

function pintarTodo() {
  pintarClientes();
  pintarCategorias();
  pintarProductos();
  pintarCarrito();
  pintarRuleta();
  actualizarEstadoRuleta();
}

// ---------- ACCIONES DEL CARRITO ----------

// Añade 1 unidad (o crea la línea). Avisa si se supera el stock.
function sumarUnidad(idProducto) {
  const producto = buscarProducto(idProducto);
  if (!producto) {
    return;
  }
  const linea = carritoActual().find(l => l.producto_id === idProducto);
  const cantidadActual = linea ? linea.cantidad : 0;

  if (cantidadActual + 1 > producto.stock) {
    const texto = producto.stock === 1
      ? "Solo queda 1 unidad."
      : `Solo quedan ${producto.stock} unidades.`;
    mostrarAviso("stock", texto, "warning", 3);
    return;
  }

  if (linea) {
    linea.cantidad++;
  } else {
    carritoActual().push({ producto_id: idProducto, cantidad: 1 });
  }
  quitarAviso("stock");
  pintarCarrito();
}

function restarUnidad(idProducto) {
  const linea = carritoActual().find(l => l.producto_id === idProducto);
  if (!linea) {
    return;
  }
  linea.cantidad--;
  if (linea.cantidad <= 0) {
    quitarLinea(idProducto);
    return;
  }
  pintarCarrito();
}

function quitarLinea(idProducto) {
  carritos[clienteActual] = carritoActual().filter(l => l.producto_id !== idProducto);
  pintarCarrito();
}

function comprar() {
  carritos[clienteActual] = [];
  descuentos[clienteActual] = 0;   // el descuento se consume con la compra
  mostrarAviso("compra", "Compra realizada. ¡Gracias!", "success", 4);
  pintarCarrito();
  actualizarEstadoRuleta();
}

// ---------- ACCIONES DE LA RULETA ----------

function girarRuleta() {
  if (ruletaGirando) {
    return;
  }
  if (!clienteActual) {
    document.getElementById("mensajeRuleta").textContent = "Elige un cliente primero.";
    return;
  }
  if (ruletaUsada[clienteActual]) {
    actualizarEstadoRuleta();
    return;
  }

  ruletaGirando = true;
  document.getElementById("botonGirar").disabled = true;
  document.getElementById("mensajeRuleta").textContent = "";

  // Elegimos el premio y calculamos cuánto hay que girar para que quede bajo el puntero
  const indice = Math.floor(Math.random() * premios.length);
  const grados = 360 / premios.length;
  const centroSector = indice * grados + grados / 2;
  const vueltas = 5 * 360;
  // Sumamos a la rotación anterior para que siempre gire hacia delante
  rotacionRuleta += vueltas + (360 - (rotacionRuleta % 360)) + (360 - centroSector);

  // El premio se guarda ya a nombre del cliente que ha girado,
  // aunque cambie de cliente mientras la ruleta gira
  const clienteQueGira = clienteActual;

  const ruleta = document.getElementById("ruleta");
  ruleta.addEventListener("transitionend", () => {
    terminarGiro(indice, clienteQueGira);
  }, { once: true });
  ruleta.style.transform = `rotate(${rotacionRuleta}deg)`;
}

function terminarGiro(indice, idCliente) {
  const premio = premios[indice];
  ruletaUsada[idCliente] = true;
  descuentos[idCliente] = premio.descuento;
  ruletaGirando = false;

  if (idCliente === clienteActual) {
    document.getElementById("mensajeRuleta").textContent = premio.descuento > 0
      ? `¡Has ganado un ${premio.descuento}% de descuento!`
      : "¡Casi! Esta vez no hay premio.";
  } else {
    actualizarEstadoRuleta();
  }
  pintarCarrito();
}

// ---------- FILTROS DESPLEGABLES ----------

// Número en el botón "Filtros" con cuántos filtros hay activos
function actualizarInsigniaFiltros() {
  const activos = (categoriaActiva !== 0 ? 1 : 0) + (precioMin !== null ? 1 : 0) + (precioMax !== null ? 1 : 0);
  const insignia = document.getElementById("filtrosActivos");
  insignia.textContent = activos;
  insignia.classList.toggle("d-none", activos === 0);
}

// ---------- IMAGEN AMPLIADA ----------

function abrirImagen(id) {
  const p = buscarProducto(id);
  if (!p) {
    return;
  }
  productoAmpliado = id;
  document.getElementById("tituloImagen").textContent = p.nombre;
  document.getElementById("descripcionImagen").textContent = p.descripcion || "";
  document.getElementById("precioImagen").textContent = formatoEuro(p.precio);
  document.getElementById("botonAnadirImagen").disabled = p.stock === 0;

  // Foto entera; si no existe, se muestra el icono de la categoría en grande
  const visor = document.getElementById("visorImagen");
  const icono = iconoDe(Number(p.categoria_id));
  visor.innerHTML = `<img src="img/${p.id}.jpg" alt="${escapar(p.nombre)}" class="imagen-grande">`;
  visor.querySelector("img").addEventListener("error", () => {
    visor.innerHTML = `<div class="icono-grande">${icono}</div>`;
  });

  bootstrap.Modal.getOrCreateInstance(document.getElementById("modalImagen")).show();
}

// ---------- EVENTOS ----------

// Clic en una categoría: cambia el filtro y repinta
document.getElementById("categorias").addEventListener("click", evento => {
  const boton = evento.target.closest("button[data-id]");
  if (!boton) {
    return;
  }
  categoriaActiva = Number(boton.dataset.id);
  pintarCategorias();
  pintarProductos();
});

// Escribir en el buscador
document.getElementById("buscador").addEventListener("input", evento => {
  textoBusqueda = evento.target.value.trim().toLowerCase();
  pintarProductos();
});

// Filtro de precio
document.getElementById("precioMin").addEventListener("input", evento => {
  precioMin = leerPrecio(evento.target);
  pintarProductos();
});

document.getElementById("precioMax").addEventListener("input", evento => {
  precioMax = leerPrecio(evento.target);
  pintarProductos();
});

document.getElementById("limpiarPrecio").addEventListener("click", () => {
  precioMin = null;
  precioMax = null;
  document.getElementById("precioMin").value = "";
  document.getElementById("precioMax").value = "";
  pintarProductos();
});

// Clic en "Añadir"
document.getElementById("productos").addEventListener("click", evento => {
  // Clic en la imagen: se abre en grande
  const imagen = evento.target.closest(".producto-imagen[data-ver]");
  if (imagen) {
    abrirImagen(Number(imagen.dataset.ver));
    return;
  }
  const boton = evento.target.closest("button[data-id]");
  if (!boton || boton.disabled) {
    return;
  }
  sumarUnidad(Number(boton.dataset.id));
});

// Clic en −, + o × del carrito
document.getElementById("lineasCarrito").addEventListener("click", evento => {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) {
    return;
  }
  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === "sumar") {
    sumarUnidad(id);
  } else if (boton.dataset.accion === "restar") {
    restarUnidad(id);
  } else if (boton.dataset.accion === "quitar") {
    quitarLinea(id);
  }
});

// Cambiar de cliente: se muestra el carrito (y el estado de la ruleta) de ese cliente
document.getElementById("selectorCliente").addEventListener("change", evento => {
  clienteActual = Number(evento.target.value);
  quitarAviso("stock");
  pintarCarrito();
  actualizarEstadoRuleta();
});

document.getElementById("botonComprar").addEventListener("click", comprar);
document.getElementById("botonGirar").addEventListener("click", girarRuleta);

// "Añadir al carrito" desde la imagen ampliada
document.getElementById("botonAnadirImagen").addEventListener("click", () => {
  sumarUnidad(productoAmpliado);
});

// ---------- ARRANQUE ----------

async function iniciar() {
  // Las dos cargas van a la vez y cada una controla sus propios errores
  await Promise.all([cargarCatalogo(), cargarClientes()]);
  pintarTodo();
}

iniciar();