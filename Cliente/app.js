
let categorias = [];        // [{id, nombre}]
let productos = [];         // [{id, nombre, descripcion, precio, stock, categoria_id}]
let clientes = [];          // [{id, nombre, email}]
let catalogoCargado = false;
let clienteActual = 0;      // id del cliente elegido (0 = ninguno)
let categoriaActiva = 0;    // 0 = "Todos"
const carritos = {
  1: [{ producto_id: 1, cantidad: 2 }, { producto_id: 7, cantidad: 1 }],
  2: [{ producto_id: 4, cantidad: 3 }, { producto_id: 10, cantidad: 1 }]
};
function formatoEuro(numero) {
  return numero.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}
function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}
function buscarProducto(id) {
  return productos.find(p => p.id === id);
}
function carritoActual() {
  if (!carritos[clienteActual]) {
    carritos[clienteActual] = [];
  }
  return carritos[clienteActual];
}
function mostrarAviso(clave, texto, tipo = "danger", segundos = 0) {
  quitarAviso(clave);
  const aviso = document.createElement("div");
  aviso.className = `alert alert-${tipo} py-2`;
  aviso.dataset.clave = clave;
  aviso.textContent = texto;
  document.getElementById("avisos").appendChild(aviso);
  if (segundos > 0) {
    setTimeout(() => quitarAviso(clave), segundos * 1000);
  }
}

function quitarAviso(clave) {
  const aviso = document.querySelector(`#avisos [data-clave="${clave}"]`);
  if (aviso) {
    aviso.remove();
  }
}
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
      const clase = c.id === categoriaActiva ? "btn-libro" : "btn-libro-borde";
      return `<button class="btn btn-sm ${clase}" data-id="${c.id}">${escapar(c.nombre)}</button>`;
    })
    .join("");
}

function pintarProductos() {
  const contenedor = document.getElementById("productos");
  if (!catalogoCargado) {
    contenedor.innerHTML = "";
    return;
  }

  // Filtrar por categoría (0 = todos)
  const visibles = productos.filter(
    p => categoriaActiva === 0 || p.categoria_id === categoriaActiva
  );

  if (visibles.length === 0) {
    contenedor.innerHTML = '<p class="text-muted">No hay productos.</p>';
    return;
  }

  contenedor.innerHTML = visibles
    .map(p => {
      const agotado = p.stock === 0;
      return `
        <div class="col-sm-6 col-xl-4">
          <div class="card tarjeta-producto cat-${p.categoria_id} ${agotado ? "agotado" : ""}">
            <div class="card-body d-flex flex-column">
              <h3 class="h6 card-title">
                ${escapar(p.nombre)}
                ${agotado ? '<span class="badge text-bg-secondary ms-1">Agotado</span>' : ""}
              </h3>
              <p class="card-text text-muted small flex-grow-1">${escapar(p.descripcion || "")}</p>
              <div class="d-flex justify-content-between align-items-center">
                <span class="precio">${formatoEuro(p.precio)}</span>
                <button class="btn btn-libro btn-sm" data-id="${p.id}" ${agotado ? "disabled" : ""}>
                  Añadir
                </button>
              </div>
            </div>
          </div>
        </div>`;
    })
    .join("");
}

function pintarCarrito() {
  // Solo se pintan las líneas cuyo producto existe en el catálogo
  const lineas = carritoActual().filter(l => buscarProducto(l.producto_id));
  const contenedor = document.getElementById("lineasCarrito");

  if (lineas.length === 0) {
    contenedor.innerHTML = '<p class="text-muted mb-0">Tu carrito está vacío</p>';
  } else {
    contenedor.innerHTML = lineas
      .map(l => {
        const p = buscarProducto(l.producto_id);
        return `
          <div class="d-flex align-items-center gap-2 py-2 border-bottom">
            <div class="flex-grow-1">
              <div class="fw-semibold small">${escapar(p.nombre)}</div>
              <div class="d-flex align-items-center gap-1 mt-1">
                <button class="btn btn-outline-secondary btn-sm" data-accion="restar" data-id="${p.id}">−</button>
                <span class="cantidad">${l.cantidad}</span>
                <button class="btn btn-outline-secondary btn-sm" data-accion="sumar" data-id="${p.id}">+</button>
              </div>
            </div>
            <span class="fw-semibold">${formatoEuro(p.precio * l.cantidad)}</span>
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
  const carrito = carritoActual();
  const linea = carrito.find(l => l.producto_id === idProducto);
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
    carrito.push({ producto_id: idProducto, cantidad: 1 });
  }
  quitarAviso("stock");
  pintarCarrito();
}

function restarUnidad(idProducto) {
  const carrito = carritoActual();
  const linea = carrito.find(l => l.producto_id === idProducto);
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

// Clic en una categoría
document.getElementById("categorias").addEventListener("click", evento => {
  const boton = evento.target.closest("button[data-id]");
  if (!boton) {
    return;
  }
  categoriaActiva = Number(boton.dataset.id);
  pintarCategorias();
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

document.getElementById("selectorCliente").addEventListener("change", evento => {
  clienteActual = Number(evento.target.value);
  quitarAviso("stock");
  pintarCarrito();
});

document.getElementById("botonComprar").addEventListener("click", comprar);


async function iniciar() {
  // Las dos cargas van a la vez y cada una controla sus propios errores
  await Promise.all([cargarCatalogo(), cargarClientes()]);
  pintarTodo();
}

iniciar();