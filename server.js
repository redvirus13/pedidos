const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const PEDIDOS_DIR = path.join(__dirname, 'pedidos');
const HORAS_VIDA = 24;

if (!fs.existsSync(PEDIDOS_DIR)) {
  fs.mkdirSync(PEDIDOS_DIR);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function generarId() {
  // Genera un id corto tipo "12", incremental basado en archivos existentes
  const archivos = fs.readdirSync(PEDIDOS_DIR).filter(f => f.endsWith('.txt'));
  const numeros = archivos
    .map(f => parseInt(f.replace('.txt', '')))
    .filter(n => !isNaN(n));
  const siguiente = numeros.length ? Math.max(...numeros) + 1 : 1;
  return siguiente.toString();
}

// Crear un pedido nuevo
app.post('/api/pedidos', (req, res) => {
  const { lineas, total, cliente } = req.body;

  if (!Array.isArray(lineas) || lineas.length === 0) {
    return res.status(400).json({ error: 'El pedido no tiene productos' });
  }

  const id = generarId();
  const fecha = new Date().toISOString();

  const contenido = {
    id,
    fecha,
    cliente: cliente || 'Sin nombre',
    lineas,
    total
  };

  fs.writeFileSync(
    path.join(PEDIDOS_DIR, id + '.txt'),
    JSON.stringify(contenido, null, 2)
  );

  res.json({ id, url: '/pedido/' + id });
});

// Consultar un pedido existente
app.get('/api/pedidos/:id', (req, res) => {
  const archivo = path.join(PEDIDOS_DIR, req.params.id + '.txt');

  if (!fs.existsSync(archivo)) {
    return res.status(404).json({ error: 'Pedido no encontrado o ya expiró' });
  }

  const contenido = JSON.parse(fs.readFileSync(archivo, 'utf-8'));
  res.json(contenido);
});

// Página que muestra el pedido (yumy.com/pedido/12)
app.get('/pedido/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'pedido.html'));
});

// Limpieza automática: borra pedidos con más de 24 horas
function limpiarPedidosViejos() {
  const archivos = fs.readdirSync(PEDIDOS_DIR).filter(f => f.endsWith('.txt'));
  const ahora = Date.now();

  archivos.forEach(archivo => {
    const ruta = path.join(PEDIDOS_DIR, archivo);
    const datos = fs.statSync(ruta);
    const horasTranscurridas = (ahora - datos.mtimeMs) / (1000 * 60 * 60);

    if (horasTranscurridas > HORAS_VIDA) {
      fs.unlinkSync(ruta);
      console.log('Pedido expirado eliminado: ' + archivo);
    }
  });
}

// Revisa cada hora si hay pedidos que limpiar
setInterval(limpiarPedidosViejos, 60 * 60 * 1000);
limpiarPedidosViejos();

app.listen(PORT, () => {
  console.log('Servidor YÜMY pedidos corriendo en puerto ' + PORT);
});
