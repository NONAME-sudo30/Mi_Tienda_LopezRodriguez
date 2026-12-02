// =====================================================
// El rincón de Luismi · Parte 2 · datos desde catalogo.json
// =====================================================

// ---------- DATOS (variables globales) ----------
let categorias = [];          // [{id, nombre}]
let productos = [];           // [{id, nombre, descripcion, precio, stock, categoria_id}]
let catalogoCargado = false;
let categoriaActiva = 0;      // 0 = "Todos"
let textoBusqueda = "";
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

// Productos que se ven según la categoría elegida y el texto del buscador
function productosVisibles() {
  return productos.filter(p => {
    // Number() por si en el JSON el id viniera como texto ("2")
    const encajaCategoria = categoriaActiva === 0 || Number(p.categoria_id) === categoriaActiva;
    const texto = `${p.nombre} ${p.descripcion || ""}`.toLowerCase();
    const encajaTexto = texto.includes(textoBusqueda);
    return encajaCategoria && encajaTexto;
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
        <div class="col-6 col-md-4">
          <article class="producto cat-${p.categoria_id} ${agotado ? "agotado" : ""}">
            ${agotado ? '<span class="etiqueta-agotado">Agotado</span>' : ""}
            <div class="producto-imagen">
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

  // Total y contador (reduce suma todas las líneas)
  const total = lineas.reduce((suma, l) => suma + buscarProducto(l.producto_id).precio * l.cantidad, 0);
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  document.getElementById("totalCarrito").textContent = formatoEuro(total);
  document.getElementById("contadorCarrito").textContent = unidades;
  document.getElementById("botonComprar").disabled = lineas.length === 0;
}

function pintarTodo() {
  pintarClientes();
  pintarCategorias();
  pintarProductos();
  pintarCarrito();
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
  mostrarAviso("compra", "Compra realizada. ¡Gracias!", "success", 4);
  pintarCarrito();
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

// Clic en "Añadir"
document.getElementById("productos").addEventListener("click", evento => {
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

// Cambiar de cliente: se muestra el carrito de ese cliente
document.getElementById("selectorCliente").addEventListener("change", evento => {
  clienteActual = Number(evento.target.value);
  quitarAviso("stock");
  pintarCarrito();
});

document.getElementById("botonComprar").addEventListener("click", comprar);

// ---------- ARRANQUE ----------

async function iniciar() {
  // Las dos cargas van a la vez y cada una controla sus propios errores
  await Promise.all([cargarCatalogo(), cargarClientes()]);
  pintarTodo();
}

iniciar();