// api-rest-extendida.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const { body, param, query, validationResult } = require('express-validator');
const { AppError, ValidationError, NotFoundError } = require('./errores');

// Crear aplicación
const app = express();
app.use(express.json());

// Base de datos simulada
let tareas = [
  { id: 1, titulo: 'Aprender Express', descripcion: 'Completar tutorial', completada: false, prioridad: 'alta', usuarioId: 1, categoriaId: 1, fechaCreacion: '2025-12-01T10:00:00Z' },
  { id: 2, titulo: 'Crear API', descripcion: 'Implementar endpoints', completada: true, prioridad: 'media', usuarioId: 1, categoriaId: 1, fechaCreacion: '2025-12-02T11:00:00Z', fechaCompletado: '2025-12-05T15:00:00Z' },
  { id: 3, titulo: 'Testing', descripcion: 'Probar con Postman', completada: false, prioridad: 'baja', usuarioId: 2, categoriaId: 2, fechaCreacion: '2025-12-03T09:00:00Z' },
  { id: 4, titulo: 'Documentación', descripcion: 'Escribir README', completada: true, prioridad: 'media', usuarioId: 1, categoriaId: 3, fechaCreacion: '2025-12-04T14:00:00Z', fechaCompletado: '2025-12-07T16:00:00Z' },
  { id: 5, titulo: 'Deploy', descripcion: 'Subir a producción', completada: false, prioridad: 'alta', usuarioId: 2, categoriaId: 1, fechaCreacion: '2025-12-06T08:00:00Z' }
];

let categorias = [
  { id: 1, nombre: 'Desarrollo', descripcion: 'Tareas de programación', color: '#3B82F6' },
  { id: 2, nombre: 'Testing', descripcion: 'Pruebas y QA', color: '#10B981' },
  { id: 3, nombre: 'Documentación', descripcion: 'Docs y guías', color: '#F59E0B' },
  { id: 4, nombre: 'Personal', descripcion: 'Tareas personales', color: '#8B5CF6' }
];

let usuarios = [
  { id: 1, nombre: 'Admin', email: 'admin@example.com' },
  { id: 2, nombre: 'Usuario', email: 'user@example.com' }
];

let siguienteIdTarea = 6;
let siguienteIdCategoria = 5;

// Sistema de Logs
const LOG_FILE = path.join(__dirname, 'api-logs.log');

function escribirLog(tipo, usuario, accion, detalles = {}) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    tipo,
    usuario: usuario ? `${usuario.userId} (${usuarios.find(u => u.id === usuario.userId)?.nombre || 'Desconocido'})` : 'Sistema',
    accion,
    detalles,
    ip: 'localhost'
  };

  const logString = JSON.stringify(logEntry) + '\n';

  fs.appendFile(LOG_FILE, logString, (err) => {
    if (err) console.error('Error escribiendo log:', err);
  });

  // También mostrar en consola en desarrollo
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[${tipo.toUpperCase()}] ${accion}`, detalles);
  }
}

// Middleware de logging
app.use((req, res, next) => {
  const inicio = Date.now();
  
  res.on('finish', () => {
    const duracion = Date.now() - inicio;
    escribirLog('REQUEST', req.usuario, `${req.method} ${req.path}`, {
      statusCode: res.statusCode,
      duracion: `${duracion}ms`,
      query: req.query,
      params: req.params
    });
  });

  next();
});

// Middleware de validación
const validarErrores = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError('Datos inválidos', errors.array());
  }
  next();
};

// Funciones helper
function encontrarTarea(id, usuarioId = null) {
  const tarea = tareas.find(t => t.id === parseInt(id));
  if (!tarea) {
    throw new NotFoundError('Tarea');
  }
  if (usuarioId && tarea.usuarioId !== usuarioId) {
    throw new AppError('No tienes permisos para acceder a esta tarea', 403);
  }
  return tarea;
}

function encontrarUsuario(id) {
  const usuario = usuarios.find(u => u.id === parseInt(id));
  if (!usuario) {
    throw new NotFoundError('Usuario');
  }
  return usuario;
}

function encontrarCategoria(id) {
  const categoria = categorias.find(c => c.id === parseInt(id));
  if (!categoria) {
    throw new NotFoundError('Categoría');
  }
  return categoria;
}

// Middleware de autenticación simulada
function autenticar(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Token de autenticación requerido', 401);
  }

  const token = authHeader.substring(7);
  const payload = { userId: token === 'admin-token' ? 1 : 2 };
  req.usuario = payload;
  next();
}

// Crear routers modulares
const tareasRouter = express.Router();
const usuariosRouter = express.Router();
const categoriasRouter = express.Router();
const estadisticasRouter = express.Router();
const logsRouter = express.Router();

// Middleware común para routers
tareasRouter.use(autenticar);
usuariosRouter.use(autenticar);
categoriasRouter.use(autenticar);
estadisticasRouter.use(autenticar);
logsRouter.use(autenticar);

// ==================== RUTAS DE LOGS ====================

// GET /logs - Obtener logs del sistema (solo admin)
logsRouter.get('/',
  [
    query('tipo').optional().isIn(['INFO', 'CREATE', 'UPDATE', 'DELETE', 'REQUEST', 'ERROR']),
    query('limite').optional().isInt({ min: 1, max: 1000 })
  ],
  validarErrores,
  (req, res) => {
    // Solo admin puede ver logs
    if (req.usuario.userId !== 1) {
      throw new AppError('Solo administradores pueden ver los logs', 403);
    }

    const { tipo, limite = 100 } = req.query;

    fs.readFile(LOG_FILE, 'utf8', (err, data) => {
      if (err) {
        if (err.code === 'ENOENT') {
          return res.json({ logs: [], mensaje: 'No hay logs disponibles' });
        }
        throw new AppError('Error al leer los logs', 500);
      }

      let logs = data
        .trim()
        .split('\n')
        .filter(line => line)
        .map(line => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
        .filter(log => log !== null);

      // Filtrar por tipo si se especifica
      if (tipo) {
        logs = logs.filter(log => log.tipo === tipo);
      }

      // Limitar cantidad
      logs = logs.slice(-parseInt(limite));

      // Ordenar por timestamp descendente (más recientes primero)
      logs.reverse();

      escribirLog('INFO', req.usuario, 'Consultar logs', { 
        tipo: tipo || 'todos',
        cantidad: logs.length 
      });

      res.json({
        logs,
        total: logs.length,
        filtros: { tipo: tipo || 'todos', limite }
      });
    });
  }
);

// DELETE /logs - Limpiar logs (solo admin)
logsRouter.delete('/',
  (req, res) => {
    // Solo admin puede limpiar logs
    if (req.usuario.userId !== 1) {
      throw new AppError('Solo administradores pueden limpiar los logs', 403);
    }

    fs.writeFile(LOG_FILE, '', (err) => {
      if (err) {
        throw new AppError('Error al limpiar los logs', 500);
      }

      escribirLog('DELETE', req.usuario, 'Limpiar logs del sistema');

      res.json({ mensaje: 'Logs limpiados correctamente' });
    });
  }
);

// ==================== RUTAS PRINCIPALES ====================

// Usar routers en la aplicación
app.use('/api/tareas', tareasRouter);
app.use('/api/usuarios', usuariosRouter);
app.use('/api/categorias', categoriasRouter);
app.use('/api/estadisticas', estadisticasRouter);
app.use('/api/logs', logsRouter);

// Ruta de login simulada
app.post('/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (email === 'admin@example.com' && password === 'admin123') {
    escribirLog('INFO', null, 'Login exitoso', { email });
    res.json({ token: 'admin-token', usuario: { id: 1, nombre: 'Admin' } });
  } else if (email === 'user@example.com' && password === 'user123') {
    escribirLog('INFO', null, 'Login exitoso', { email });
    res.json({ token: 'user-token', usuario: { id: 2, nombre: 'Usuario' } });
  } else {
    escribirLog('ERROR', null, 'Login fallido', { email });
    res.status(401).json({ error: 'Credenciales inválidas' });
  }
});

// Información de la API
app.get('/', (req, res) => {
  res.json({
    nombre: 'API REST Extendida con Express',
    version: '2.0.0',
    descripcion: 'API con categorías, estadísticas, búsqueda avanzada y sistema de logs',
    caracteristicas: [
      'Sistema de categorías para organizar tareas',
      'Estadísticas de productividad por usuario',
      'Estadísticas de tareas completadas por día',
      'Búsqueda avanzada con operadores booleanos (AND/OR)',
      'Sistema de logs que registra todas las operaciones',
      'Autenticación con tokens Bearer',
      'Validación completa de datos',
      'Paginación y filtros avanzados'
    ],
    endpoints: {
      auth: {
        'POST /auth/login': 'Autenticación (email y password)'
      },
      tareas: {
        'GET /api/tareas': 'Listar tareas (filtros: completada, prioridad, categoria_id, q, busqueda_avanzada, operador)',
        'GET /api/tareas/:id': 'Obtener tarea específica',
        'POST /api/tareas': 'Crear tarea',
        'PUT /api/tareas/:id': 'Actualizar tarea completa',
        'PATCH /api/tareas/:id': 'Actualizar tarea parcial',
        'DELETE /api/tareas/:id': 'Eliminar tarea'
      },
      categorias: {
        'GET /api/categorias': 'Listar categorías con estadísticas',
        'GET /api/categorias/:id': 'Obtener categoría específica',
        'POST /api/categorias': 'Crear categoría',
        'PUT /api/categorias/:id': 'Actualizar categoría',
        'DELETE /api/categorias/:id': 'Eliminar categoría'
      },
      estadisticas: {
        'GET /api/estadisticas/general': 'Estadísticas generales del usuario',
        'GET /api/estadisticas/por-dia': 'Tareas completadas por día (param: dias)',
        'GET /api/estadisticas/productividad': 'Productividad por usuario (solo admin)'
      },
      usuarios: {
        'GET /api/usuarios/:id': 'Obtener perfil de usuario'
      },
      logs: {
        'GET /api/logs': 'Obtener logs del sistema (solo admin, params: tipo, limite)',
        'DELETE /api/logs': 'Limpiar logs (solo admin)'
      }
    },
    ejemplos: {
      login: {
        descripcion: 'Autenticarse en el sistema',
        metodo: 'POST',
        url: '/auth/login',
        body: {
          email: 'admin@example.com',
          password: 'admin123'
        }
      },
      busquedaSimple: {
        descripcion: 'Buscar tareas por término',
        metodo: 'GET',
        url: '/api/tareas?q=express',
        headers: { Authorization: 'Bearer admin-token' }
      },
      busquedaAvanzadaAND: {
        descripcion: 'Buscar tareas que contengan TODOS los términos',
        metodo: 'GET',
        url: '/api/tareas?busqueda_avanzada=express,api&operador=AND',
        headers: { Authorization: 'Bearer admin-token' }
      },
      busquedaAvanzadaOR: {
        descripcion: 'Buscar tareas que contengan AL MENOS uno de los términos',
        metodo: 'GET',
        url: '/api/tareas?busqueda_avanzada=testing,documentación&operador=OR',
        headers: { Authorization: 'Bearer admin-token' }
      },
      crearCategoria: {
        descripcion: 'Crear nueva categoría',
        metodo: 'POST',
        url: '/api/categorias',
        headers: { Authorization: 'Bearer admin-token' },
        body: {
          nombre: 'Backend',
          descripcion: 'Desarrollo backend',
          color: '#3B82F6'
        }
      },
      crearTareaConCategoria: {
        descripcion: 'Crear tarea asignando categoría',
        metodo: 'POST',
        url: '/api/tareas',
        headers: { Authorization: 'Bearer admin-token' },
        body: {
          titulo: 'Implementar autenticación JWT',
          descripcion: 'Añadir autenticación real con JWT',
          prioridad: 'alta',
          categoriaId: 1
        }
      },
      estadisticasPorDia: {
        descripcion: 'Ver tareas completadas en últimos 14 días',
        metodo: 'GET',
        url: '/api/estadisticas/por-dia?dias=14',
        headers: { Authorization: 'Bearer admin-token' }
      },
      verLogs: {
        descripcion: 'Ver últimos 50 logs de tipo CREATE',
        metodo: 'GET',
        url: '/api/logs?tipo=CREATE&limite=50',
        headers: { Authorization: 'Bearer admin-token' }
      }
    },
    credenciales: {
      admin: { email: 'admin@example.com', password: 'admin123', token: 'admin-token' },
      usuario: { email: 'user@example.com', password: 'user123', token: 'user-token' }
    },
    notas: [
      'Todos los endpoints (excepto / y /auth/login) requieren autenticación',
      'Usa el header: Authorization: Bearer {token}',
      'Los logs se guardan en el archivo api-logs.log',
      'La búsqueda avanzada acepta términos separados por comas',
      'El operador puede ser AND (todos los términos) o OR (al menos uno)'
    ]
  });
});

// Middleware de error centralizado
app.use((error, req, res, next) => {
  console.error('Error:', error);

  escribirLog('ERROR', req.usuario, 'Error en la aplicación', {
    mensaje: error.message,
    statusCode: error.statusCode || 500
  });

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      error: error.message,
      ...(error.details && { detalles: error.details }),
      timestamp: new Date().toISOString()
    });
  }

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: error.errors,
      timestamp: new Date().toISOString()
    });
  }

  res.status(500).json({
    error: 'Error interno del servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
    timestamp: new Date().toISOString()
  });
});

// Middleware 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    metodo: req.method,
    ruta: req.url,
    sugerencias: [
      'GET / - Información completa de la API',
      'POST /auth/login - Autenticación',
      'GET /api/tareas - Listar tareas (requiere auth)',
      'GET /api/categorias - Listar categorías (requiere auth)',
      'GET /api/estadisticas/general - Ver estadísticas (requiere auth)'
    ],
    timestamp: new Date().toISOString()
  });
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║     🚀 API REST EXTENDIDA CON EXPRESS - v2.0.0            ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`📡 Servidor ejecutándose en: http://localhost:${PORT}`);
  console.log(`📖 Documentación completa: http://localhost:${PORT}`);
  console.log('');
  console.log('🔐 CREDENCIALES DE ACCESO:');
  console.log('   Admin:   admin@example.com / admin123');
  console.log('   Usuario: user@example.com / user123');
  console.log('');
  console.log('✨ NUEVAS CARACTERÍSTICAS:');
  console.log('   ✓ Sistema de categorías para tareas');
  console.log('   ✓ Estadísticas de productividad');
  console.log('   ✓ Búsqueda avanzada con AND/OR');
  console.log('   ✓ Sistema de logs en api-logs.log');
  console.log('');
  console.log('📊 ENDPOINTS PRINCIPALES:');
  console.log('   POST   /auth/login');
  console.log('   GET    /api/tareas?busqueda_avanzada=term1,term2&operador=AND');
  console.log('   GET    /api/categorias');
  console.log('   GET    /api/estadisticas/general');
  console.log('   GET    /api/estadisticas/por-dia?dias=7');
  console.log('   GET    /api/estadisticas/productividad (solo admin)');
  console.log('   GET    /api/logs?tipo=CREATE&limite=50 (solo admin)');
  console.log('');
  console.log('💡 Tip: Visita http://localhost:' + PORT + ' para ver la documentación completa');
  console.log('');

  escribirLog('INFO', null, 'Servidor iniciado', { puerto: PORT });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Cerrando servidor...');
  escribirLog('INFO', null, 'Servidor detenido');
  process.exit(0);
});

// GET /tareas - Listar tareas con filtros avanzados y búsqueda booleana
tareasRouter.get('/',
  [
    query('completada').optional().isIn(['true', 'false']),
    query('prioridad').optional().isIn(['baja', 'media', 'alta']),
    query('categoria_id').optional().isInt({ min: 1 }),
    query('pagina').optional().isInt({ min: 1 }),
    query('limite').optional().isInt({ min: 1, max: 100 }),
    query('ordenar').optional().isIn(['titulo', 'prioridad', 'fecha', 'categoria'])
  ],
  validarErrores,
  (req, res) => {
    let resultados = [...tareas];
    const {
      completada,
      prioridad,
      categoria_id,
      pagina = 1,
      limite = 10,
      ordenar,
      q, // búsqueda simple
      busqueda_avanzada, // búsqueda con operadores AND/OR
      operador = 'AND' // Operador por defecto
    } = req.query;

    // Filtrar por usuario autenticado
    resultados = resultados.filter(t => t.usuarioId === req.usuario.userId);

    // Filtros básicos
    if (completada !== undefined) {
      resultados = resultados.filter(t => t.completada === (completada === 'true'));
    }

    if (prioridad) {
      resultados = resultados.filter(t => t.prioridad === prioridad);
    }

    if (categoria_id) {
      resultados = resultados.filter(t => t.categoriaId === parseInt(categoria_id));
    }

    // Búsqueda simple
    if (q) {
      const termino = q.toLowerCase();
      resultados = resultados.filter(t =>
        t.titulo.toLowerCase().includes(termino) ||
        t.descripcion.toLowerCase().includes(termino)
      );
    }

    // Búsqueda avanzada con operadores booleanos
    if (busqueda_avanzada) {
      const terminos = busqueda_avanzada.split(',').map(t => t.trim().toLowerCase());
      
      if (operador.toUpperCase() === 'AND') {
        // Todos los términos deben estar presentes
        resultados = resultados.filter(t => {
          const texto = `${t.titulo} ${t.descripcion}`.toLowerCase();
          return terminos.every(termino => texto.includes(termino));
        });
      } else if (operador.toUpperCase() === 'OR') {
        // Al menos uno de los términos debe estar presente
        resultados = resultados.filter(t => {
          const texto = `${t.titulo} ${t.descripcion}`.toLowerCase();
          return terminos.some(termino => texto.includes(termino));
        });
      }
    }

    // Ordenamiento
    if (ordenar) {
      switch (ordenar) {
        case 'titulo':
          resultados.sort((a, b) => a.titulo.localeCompare(b.titulo));
          break;
        case 'prioridad':
          const prioridades = { baja: 1, media: 2, alta: 3 };
          resultados.sort((a, b) => prioridades[b.prioridad] - prioridades[a.prioridad]);
          break;
        case 'fecha':
          resultados.sort((a, b) => new Date(b.fechaCreacion) - new Date(a.fechaCreacion));
          break;
        case 'categoria':
          resultados.sort((a, b) => a.categoriaId - b.categoriaId);
          break;
      }
    }

    // Paginación
    const paginaNum = parseInt(pagina);
    const limiteNum = parseInt(limite);
    const inicio = (paginaNum - 1) * limiteNum;
    const paginados = resultados.slice(inicio, inicio + limiteNum);

    // Enriquecer con información de categoría
    const tareasConCategoria = paginados.map(t => ({
      ...t,
      categoria: categorias.find(c => c.id === t.categoriaId)
    }));

    escribirLog('INFO', req.usuario, 'Listar tareas', { 
      total: resultados.length, 
      pagina: paginaNum,
      filtros: { completada, prioridad, categoria_id }
    });

    res.json({
      tareas: tareasConCategoria,
      total: resultados.length,
      pagina: paginaNum,
      limite: limiteNum,
      paginasTotal: Math.ceil(resultados.length / limiteNum)
    });
  }
);

// GET /tareas/:id - Obtener tarea específica
tareasRouter.get('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const tarea = encontrarTarea(req.params.id, req.usuario.userId);
    const categoria = categorias.find(c => c.id === tarea.categoriaId);
    
    escribirLog('INFO', req.usuario, 'Obtener tarea', { tareaId: tarea.id });
    
    res.json({ ...tarea, categoria });
  }
);

// POST /tareas - Crear nueva tarea
tareasRouter.post('/',
  [
    body('titulo').trim().isLength({ min: 3, max: 100 }),
    body('descripcion').optional().trim().isLength({ max: 500 }),
    body('prioridad').optional().isIn(['baja', 'media', 'alta']),
    body('completada').optional().isBoolean(),
    body('categoriaId').optional().isInt({ min: 1 })
  ],
  validarErrores,
  (req, res) => {
    // Validar categoría si se proporciona
    if (req.body.categoriaId) {
      encontrarCategoria(req.body.categoriaId);
    }

    const nuevaTarea = {
      id: siguienteIdTarea++,
      titulo: req.body.titulo,
      descripcion: req.body.descripcion || '',
      completada: req.body.completada || false,
      prioridad: req.body.prioridad || 'media',
      categoriaId: req.body.categoriaId || 4, // Personal por defecto
      usuarioId: req.usuario.userId,
      fechaCreacion: new Date().toISOString()
    };

    tareas.push(nuevaTarea);
    
    escribirLog('CREATE', req.usuario, 'Crear tarea', { 
      tareaId: nuevaTarea.id, 
      titulo: nuevaTarea.titulo 
    });

    res.status(201).json(nuevaTarea);
  }
);

// PUT /tareas/:id - Actualizar tarea completa
tareasRouter.put('/:id',
  [
    param('id').isInt({ min: 1 }),
    body('titulo').trim().isLength({ min: 3, max: 100 }),
    body('descripcion').optional().trim().isLength({ max: 500 }),
    body('prioridad').isIn(['baja', 'media', 'alta']),
    body('completada').isBoolean(),
    body('categoriaId').optional().isInt({ min: 1 })
  ],
  validarErrores,
  (req, res) => {
    const tarea = encontrarTarea(req.params.id, req.usuario.userId);

    if (req.body.categoriaId) {
      encontrarCategoria(req.body.categoriaId);
    }

    const cambioEstado = tarea.completada !== req.body.completada;

    tarea.titulo = req.body.titulo;
    tarea.descripcion = req.body.descripcion || '';
    tarea.prioridad = req.body.prioridad;
    tarea.completada = req.body.completada;
    if (req.body.categoriaId) tarea.categoriaId = req.body.categoriaId;
    tarea.fechaActualizacion = new Date().toISOString();

    // Registrar fecha de completado
    if (cambioEstado && req.body.completada) {
      tarea.fechaCompletado = new Date().toISOString();
    } else if (cambioEstado && !req.body.completada) {
      delete tarea.fechaCompletado;
    }

    escribirLog('UPDATE', req.usuario, 'Actualizar tarea completa', { 
      tareaId: tarea.id,
      cambios: 'actualización completa'
    });

    res.json(tarea);
  }
);

// PATCH /tareas/:id - Actualizar parcialmente
tareasRouter.patch('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const tarea = encontrarTarea(req.params.id, req.usuario.userId);
    const camposPermitidos = ['titulo', 'descripcion', 'prioridad', 'completada', 'categoriaId'];

    const camposActualizados = Object.keys(req.body);
    if (camposActualizados.length === 0) {
      throw new ValidationError('Debe proporcionar al menos un campo para actualizar');
    }

    const errors = [];
    for (const campo of camposActualizados) {
      if (!camposPermitidos.includes(campo)) {
        errors.push(`${campo}: campo no permitido`);
        continue;
      }

      switch (campo) {
        case 'titulo':
          if (typeof req.body[campo] !== 'string' || req.body[campo].trim().length < 3) {
            errors.push('titulo: debe tener al menos 3 caracteres');
          }
          break;
        case 'descripcion':
          if (typeof req.body[campo] !== 'string' || req.body[campo].length > 500) {
            errors.push('descripcion: no puede exceder 500 caracteres');
          }
          break;
        case 'prioridad':
          if (!['baja', 'media', 'alta'].includes(req.body[campo])) {
            errors.push('prioridad: debe ser baja, media o alta');
          }
          break;
        case 'completada':
          if (typeof req.body[campo] !== 'boolean') {
            errors.push('completada: debe ser un booleano');
          }
          break;
        case 'categoriaId':
          if (typeof req.body[campo] !== 'number' || !encontrarCategoria(req.body[campo])) {
            errors.push('categoriaId: debe ser un ID de categoría válido');
          }
          break;
      }
    }

    if (errors.length > 0) {
      throw new ValidationError('Errores de validación', errors);
    }

    const cambioEstado = camposActualizados.includes('completada') && tarea.completada !== req.body.completada;

    // Aplicar actualizaciones
    for (const campo of camposActualizados) {
      tarea[campo] = campo === 'titulo' || campo === 'descripcion' ? req.body[campo].trim() : req.body[campo];
    }

    // Registrar fecha de completado
    if (cambioEstado && req.body.completada) {
      tarea.fechaCompletado = new Date().toISOString();
    } else if (cambioEstado && !req.body.completada) {
      delete tarea.fechaCompletado;
    }

    tarea.fechaActualizacion = new Date().toISOString();

    escribirLog('UPDATE', req.usuario, 'Actualizar tarea parcial', { 
      tareaId: tarea.id,
      campos: camposActualizados
    });

    res.json(tarea);
  }
);

// DELETE /tareas/:id - Eliminar tarea
tareasRouter.delete('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const indice = tareas.findIndex(t => t.id === parseInt(req.params.id) && t.usuarioId === req.usuario.userId);

    if (indice === -1) {
      throw new NotFoundError('Tarea');
    }

    const tareaEliminada = tareas.splice(indice, 1)[0];
    
    escribirLog('DELETE', req.usuario, 'Eliminar tarea', { 
      tareaId: tareaEliminada.id,
      titulo: tareaEliminada.titulo
    });

    res.json({ mensaje: 'Tarea eliminada', tarea: tareaEliminada });
  }
);

// ==================== RUTAS DE CATEGORÍAS ====================

// GET /categorias - Listar todas las categorías
categoriasRouter.get('/', (req, res) => {
  const categoriasConEstadisticas = categorias.map(cat => {
    const tareasCategoria = tareas.filter(t => 
      t.categoriaId === cat.id && t.usuarioId === req.usuario.userId
    );
    
    return {
      ...cat,
      totalTareas: tareasCategoria.length,
      tareasCompletadas: tareasCategoria.filter(t => t.completada).length,
      tareasPendientes: tareasCategoria.filter(t => !t.completada).length
    };
  });

  escribirLog('INFO', req.usuario, 'Listar categorías');

  res.json({ categorias: categoriasConEstadisticas });
});

// GET /categorias/:id - Obtener categoría específica
categoriasRouter.get('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const categoria = encontrarCategoria(req.params.id);
    const tareasCategoria = tareas.filter(t => 
      t.categoriaId === categoria.id && t.usuarioId === req.usuario.userId
    );

    escribirLog('INFO', req.usuario, 'Obtener categoría', { categoriaId: categoria.id });

    res.json({
      ...categoria,
      tareas: tareasCategoria,
      totalTareas: tareasCategoria.length
    });
  }
);

// POST /categorias - Crear nueva categoría
categoriasRouter.post('/',
  [
    body('nombre').trim().isLength({ min: 2, max: 50 }),
    body('descripcion').optional().trim().isLength({ max: 200 }),
    body('color').optional().matches(/^#[0-9A-Fa-f]{6}$/)
  ],
  validarErrores,
  (req, res) => {
    const nuevaCategoria = {
      id: siguienteIdCategoria++,
      nombre: req.body.nombre,
      descripcion: req.body.descripcion || '',
      color: req.body.color || '#6B7280'
    };

    categorias.push(nuevaCategoria);

    escribirLog('CREATE', req.usuario, 'Crear categoría', { 
      categoriaId: nuevaCategoria.id,
      nombre: nuevaCategoria.nombre
    });

    res.status(201).json(nuevaCategoria);
  }
);

// PUT /categorias/:id - Actualizar categoría
categoriasRouter.put('/:id',
  [
    param('id').isInt({ min: 1 }),
    body('nombre').trim().isLength({ min: 2, max: 50 }),
    body('descripcion').optional().trim().isLength({ max: 200 }),
    body('color').optional().matches(/^#[0-9A-Fa-f]{6}$/)
  ],
  validarErrores,
  (req, res) => {
    const categoria = encontrarCategoria(req.params.id);

    categoria.nombre = req.body.nombre;
    categoria.descripcion = req.body.descripcion || '';
    if (req.body.color) categoria.color = req.body.color;

    escribirLog('UPDATE', req.usuario, 'Actualizar categoría', { 
      categoriaId: categoria.id
    });

    res.json(categoria);
  }
);

// DELETE /categorias/:id - Eliminar categoría
categoriasRouter.delete('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const indice = categorias.findIndex(c => c.id === parseInt(req.params.id));

    if (indice === -1) {
      throw new NotFoundError('Categoría');
    }

    // Verificar si hay tareas usando esta categoría
    const tareasConCategoria = tareas.filter(t => t.categoriaId === parseInt(req.params.id));
    
    if (tareasConCategoria.length > 0) {
      throw new AppError('No se puede eliminar la categoría porque tiene tareas asociadas', 400);
    }

    const categoriaEliminada = categorias.splice(indice, 1)[0];

    escribirLog('DELETE', req.usuario, 'Eliminar categoría', { 
      categoriaId: categoriaEliminada.id,
      nombre: categoriaEliminada.nombre
    });

    res.json({ mensaje: 'Categoría eliminada', categoria: categoriaEliminada });
  }
);

// ==================== RUTAS DE ESTADÍSTICAS ====================

// GET /estadisticas/general - Estadísticas generales del usuario
estadisticasRouter.get('/general', (req, res) => {
  const tareasUsuario = tareas.filter(t => t.usuarioId === req.usuario.userId);
  const completadas = tareasUsuario.filter(t => t.completada);
  const pendientes = tareasUsuario.filter(t => !t.completada);

  const porPrioridad = {
    alta: tareasUsuario.filter(t => t.prioridad === 'alta').length,
    media: tareasUsuario.filter(t => t.prioridad === 'media').length,
    baja: tareasUsuario.filter(t => t.prioridad === 'baja').length
  };

  const porCategoria = {};
  categorias.forEach(cat => {
    porCategoria[cat.nombre] = tareasUsuario.filter(t => t.categoriaId === cat.id).length;
  });

  escribirLog('INFO', req.usuario, 'Consultar estadísticas generales');

  res.json({
    resumen: {
      total: tareasUsuario.length,
      completadas: completadas.length,
      pendientes: pendientes.length,
      tasaCompletado: tareasUsuario.length > 0 
        ? ((completadas.length / tareasUsuario.length) * 100).toFixed(2) + '%'
        : '0%'
    },
    porPrioridad,
    porCategoria
  });
});

// GET /estadisticas/por-dia - Tareas completadas por día
estadisticasRouter.get('/por-dia', (req, res) => {
  const diasParam = req.query.dias ? parseInt(req.query.dias) : 7;
  const dias = Math.min(diasParam, 90); // Máximo 90 días

  const tareasUsuario = tareas.filter(t => 
    t.usuarioId === req.usuario.userId && t.completada && t.fechaCompletado
  );

  const ahora = new Date();
  const estadisticasPorDia = [];

  for (let i = dias - 1; i >= 0; i--) {
    const fecha = new Date(ahora);
    fecha.setDate(fecha.getDate() - i);
    fecha.setHours(0, 0, 0, 0);

    const fechaSiguiente = new Date(fecha);
    fechaSiguiente.setDate(fechaSiguiente.getDate() + 1);

    const tareasDelDia = tareasUsuario.filter(t => {
      const fechaCompletado = new Date(t.fechaCompletado);
      return fechaCompletado >= fecha && fechaCompletado < fechaSiguiente;
    });

    estadisticasPorDia.push({
      fecha: fecha.toISOString().split('T')[0],
      tareasCompletadas: tareasDelDia.length,
      tareas: tareasDelDia.map(t => ({ id: t.id, titulo: t.titulo }))
    });
  }

  const totalCompletadas = estadisticasPorDia.reduce((sum, dia) => sum + dia.tareasCompletadas, 0);
  const promedioDiario = (totalCompletadas / dias).toFixed(2);

  escribirLog('INFO', req.usuario, 'Consultar estadísticas por día', { dias });

  res.json({
    periodo: `Últimos ${dias} días`,
    totalCompletadas,
    promedioDiario,
    estadisticas: estadisticasPorDia
  });
});

// GET /estadisticas/productividad - Productividad de usuarios
estadisticasRouter.get('/productividad', (req, res) => {
  // Solo admin puede ver esta estadística
  if (req.usuario.userId !== 1) {
    throw new AppError('Solo administradores pueden ver esta estadística', 403);
  }

  const estadisticasUsuarios = usuarios.map(usuario => {
    const tareasUsuario = tareas.filter(t => t.usuarioId === usuario.id);
    const completadas = tareasUsuario.filter(t => t.completada);
    
    // Calcular tiempo promedio de completado
    const tiemposCompletado = completadas
      .filter(t => t.fechaCompletado && t.fechaCreacion)
      .map(t => {
        const inicio = new Date(t.fechaCreacion);
        const fin = new Date(t.fechaCompletado);
        return (fin - inicio) / (1000 * 60 * 60 * 24); // Días
      });

    const tiempoPromedioCompletado = tiemposCompletado.length > 0
      ? (tiemposCompletado.reduce((a, b) => a + b, 0) / tiemposCompletado.length).toFixed(2)
      : 0;

    return {
      usuarioId: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      totalTareas: tareasUsuario.length,
      tareasCompletadas: completadas.length,
      tareasPendientes: tareasUsuario.length - completadas.length,
      tasaCompletado: tareasUsuario.length > 0
        ? ((completadas.length / tareasUsuario.length) * 100).toFixed(2) + '%'
        : '0%',
      tiempoPromedioCompletado: `${tiempoPromedioCompletado} días`,
      porPrioridad: {
        alta: tareasUsuario.filter(t => t.prioridad === 'alta').length,
        media: tareasUsuario.filter(t => t.prioridad === 'media').length,
        baja: tareasUsuario.filter(t => t.prioridad === 'baja').length
      }
    };
  });

  escribirLog('INFO', req.usuario, 'Consultar productividad de usuarios');

  res.json({
    usuarios: estadisticasUsuarios,
    resumen: {
      usuarioMasProductivo: estadisticasUsuarios.reduce((max, u) => 
        u.tareasCompletadas > max.tareasCompletadas ? u : max
      ),
      totalTareasGlobal: tareas.length,
      totalCompletadasGlobal: tareas.filter(t => t.completada).length
    }
  });
});

// ==================== RUTAS DE USUARIOS ====================

// GET /usuarios/:id - Obtener perfil de usuario
usuariosRouter.get('/:id',
  param('id').isInt({ min: 1 }),
  validarErrores,
  (req, res) => {
    const usuario = encontrarUsuario(req.params.id);
    const { id, nombre, email } = usuario;

    escribirLog('INFO', req.usuario, 'Consultar perfil usuario', { usuarioId: id });

    res.json({ id, nombre, email });
  }
);

// ==================== RU