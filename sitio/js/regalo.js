// Regalo del pedido (uno por compra, gratis): se elige en la ficha del producto, bajo el tamaño,
// y el checkout lo muestra ya marcado. En localStorage solo se guarda el id del regalo.
// El stock real lo da tienda-crear-pedido ({ regalos: true }); se descuenta en la base al pagarse el pedido.
import { REGALOS } from './tienda-datos.js';

const API = 'https://byzjsuxbdmbmvwoagujg.supabase.co/functions/v1/tienda-crear-pedido';
const REAL = ['qrescueid.app', 'www.qrescueid.app'].includes(location.hostname) || location.host === 'localhost:4321';
const CLAVE = 'qrescueid-regalo';

// id → unidades que quedan. Fuera de producción se usa el stock de ejemplo de tienda-datos.js;
// si el servidor no responde no se muestra ningún regalo (mejor nada que un número falso).
let pedido = null;
function cargarStock(forzar = false) {
  if (pedido && !forzar) return pedido;
  pedido = !REAL
    ? Promise.resolve(Object.fromEntries(REGALOS.map(r => [r.id, r.stock])))
    : fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ regalos: true }) })
      .then(r => (r.ok ? r.json() : {}))
      .then(d => Object.fromEntries((Array.isArray(d.regalos) ? d.regalos : [])
        .filter(g => g && typeof g.id === 'string' && Number.isInteger(g.stock) && g.stock > 0)
        .map(g => [g.id, g.stock])))
      .catch(() => ({}));
  return pedido;
}

export function leerRegalo() {
  let id = '';
  try { id = localStorage.getItem(CLAVE) || ''; } catch {}
  return REGALOS.some(r => r.id === id) ? id : '';
}

function guardarRegalo(id) {
  try { if (id) localStorage.setItem(CLAVE, id); else localStorage.removeItem(CLAVE); } catch {}
}

const span = (clase, texto, tag = 'span') => { const s = document.createElement(tag); s.className = clase; s.textContent = texto; return s; };

// Dibuja las opciones en `caja` y resuelve false si no queda ningún regalo con stock.
// Con forzar vuelve a pedir el stock (por ejemplo, si el servidor avisó que uno se agotó).
export async function pintarRegalos(caja, { forzar = false, nombre = 'regalo' } = {}) {
  const stock = await cargarStock(forzar);
  const lista = REGALOS.filter(r => stock[r.id] > 0).map(r => ({ ...r, stock: stock[r.id] }));
  caja.replaceChildren();
  // El elegido antes ya no está: se suelta para no mandarlo al pagar
  if (leerRegalo() && !lista.some(r => r.id === leerRegalo())) guardarRegalo('');
  if (!lista.length) return false;
  const actual = leerRegalo();
  const tarjeta = (valor, contenido) => {
    const label = document.createElement('label');
    label.className = 'regalo-o';
    const input = document.createElement('input');
    input.type = 'radio'; input.name = nombre; input.value = valor; input.checked = valor === actual;
    input.addEventListener('change', () => guardarRegalo(valor));
    const c = span('regalo-c', '');
    c.append(...contenido);
    label.append(input, c);
    caja.appendChild(label);
  };
  for (const r of lista) {
    const img = new Image();
    img.className = 'regalo-img'; img.src = r.img; img.alt = ''; img.width = 56; img.height = 56; img.loading = 'lazy';
    const txt = span('regalo-txt', '');
    txt.append(span('', r.nombre, 'b'), span('', r.detalle, 'small'));
    const fin = span('regalo-fin', '');
    fin.append(span('regalo-gratis', 'Gratis'), span('regalo-quedan', r.stock === 1 ? 'Queda 1' : `Quedan ${r.stock}`));
    tarjeta(r.id, [img, txt, fin]);
  }
  const sin = span('regalo-txt regalo-sin', '');
  sin.append(span('', 'No, gracias', 'b'));
  tarjeta('', [sin]);
  return true;
}

// Otra pestaña cambió el regalo: se repinta lo que esté a la vista
addEventListener('storage', e => { if (e.key === CLAVE) dispatchEvent(new CustomEvent('regalo:cambio')); });
