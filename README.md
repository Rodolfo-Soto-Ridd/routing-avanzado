# API REST Extendida con Express v2.0.0

API completa con sistema de categorías, estadísticas avanzadas, búsqueda booleana y sistema de logs.

## 🚀 Instalación y Configuración

```bash
# Crear directorio del proyecto
mkdir routing-avanzado
cd routing-avanzado

# Inicializar proyecto Node.js
npm init -y

# Instalar dependencias
npm install express express-validator

# Crear archivos necesarios
touch api-rest-extendida.js errores.js

# Ejecutar servidor
node api-rest-extendida.js
```

## 🔐 Credenciales de Acceso

| Usuario | Email | Password | Token | Permisos |
|---------|-------|----------|-------|----------|
| Admin | admin@example.com | admin123 | admin-token | Todos |
| Usuario | user@example.com | user123 | user-token | Limitados |

## 📋 Nuevas Características

### 1. Sistema de Categorías
- Organiza tareas en categorías personalizadas
- Cada categoría tiene nombre, descripción y color
- Estadísticas por categoría

### 2. Estadísticas Avanzadas
- **General**: Resumen de tareas por usuario
- **Por día**: Tareas completadas diariamente
- **Productividad**: Comparativa entre usuarios (solo admin)

### 3. Búsqueda Avanzada con Operadores Booleanos
- **AND**: Busca tareas que contengan TODOS los términos
- **OR**: Busca tareas con AL MENOS uno de los términos

### 4. Sistema de Logs
- Registra todas las operaciones en `api-logs.log`
- Incluye: timestamp, usuario, acción y detalles
- Filtrado por tipo y cantidad

## 📖 Endpoints Disponibles

### Autenticación

#### POST /auth/login
Obtiene un token de acceso.

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "admin123"
  }'
```

**Respuesta:**
```json
{
  "token": "admin-token",
  "usuario": {
    "id": 1,
    "nombre": "Admin"
  }
}
```

---

### Tareas

#### GET /api/tareas
Lista tareas con múltiples filtros.

**Parámetros de consulta:**
- `completada`: true/false
- `prioridad`: baja/media/alta
- `categoria_id`: ID de categoría
- `q`: búsqueda simple
- `busqueda_avanzada`: términos separados por comas
- `operador`: AND/OR
- `ordenar`: titulo/prioridad/fecha/categoria
- `pagina`: número de página
- `limite`: resultados por página (1-100)

**Ejemplos:**

```bash
# Búsqueda simple
curl -X GET "http://localhost:3000/api/tareas?q=express" \
  -H "Authorization: Bearer admin-token"

# Búsqueda avanzada con AND (todas las palabras)
curl -X GET "http://localhost:3000/api/tareas?busqueda_avanzada=express,api&operador=AND" \
  -H "Authorization: Bearer admin-token"

# Búsqueda avanzada con OR (al menos una palabra)
curl -X GET "http://localhost:3000/api/tareas?busqueda_avanzada=testing,documentación&operador=OR" \
  -H "Authorization: Bearer admin-token"

# Filtrar por categoría y prioridad
curl -X GET "http://localhost:3000/api/tareas?categoria_id=1&prioridad=alta" \
  -H "Authorization: Bearer admin-token"

# Tareas completadas, ordenadas por fecha
curl -X GET "http://localhost:3000/api/tareas?completada=true&ordenar=fecha" \
  -H "Authorization: Bearer admin-token"
```

#### POST /api/tareas
Crea una nueva tarea.

```bash
curl -X POST http://localhost:3000/api/tareas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin-token" \
  -d '{
    "titulo": "Implementar JWT",
    "descripcion": "Añadir autenticación con JSON Web Tokens",
    "prioridad": "alta",
    "categoriaId": 1
  }'
```

#### PATCH /api/tareas/:id
Actualiza campos específicos de una tarea.

```bash
curl -X PATCH http://localhost:3000/api/tareas/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin-token" \
  -d '{
    "completada": true,
    "prioridad": "media"
  }'
```

---

### Categorías

#### GET /api/categorias
Lista todas las categorías con estadísticas.

```bash
curl -X GET http://localhost:3000/api/categorias \
  -H "Authorization: Bearer admin-token"
```

**Respuesta:**
```json
{
  "categorias": [
    {
      "id": 1,
      "nombre": "Desarrollo",
      "descripcion": "Tareas de programación",
      "color": "#3B82F6",
      "totalTareas": 3,
      "tareasCompletadas": 1,
      "tareasPendientes": 2
    }
  ]
}
```

#### POST /api/categorias
Crea una nueva categoría.

```bash
curl -X POST http://localhost:3000/api/categorias \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin-token" \
  -d '{
    "nombre": "Backend",
    "descripcion": "Desarrollo de servidor",
    "color": "#10B981"
  }'
```

#### GET /api/categorias/:id
Obtiene una categoría con sus tareas.

```bash
curl -X GET http://localhost:3000/api/categorias/1 \
  -H "Authorization: Bearer admin-token"
```

---

### Estadísticas

#### GET /api/estadisticas/general
Estadísticas generales del usuario autenticado.

```bash
curl -X GET http://localhost:3000/api/estadisticas/general \
  -H "Authorization: Bearer admin-token"
```

**Respuesta:**
```json
{
  "resumen": {
    "total": 10,
    "completadas": 6,
    "pendientes": 4,
    "tasaCompletado": "60.00%"
  },
  "porPrioridad": {
    "alta": 3,
    "media": 5,
    "baja": 2
  },
  "porCategoria": {
    "Desarrollo": 5,
    "Testing": 2,
    "Documentación": 3
  }
}
```

#### GET /api/estadisticas/por-dia
Tareas completadas por día.

**Parámetros:**
- `dias`: número de días a consultar (1-90, default: 7)

```bash
# Últimos 14 días
curl -X GET "http://localhost:3000/api/estadisticas/por-dia?dias=14" \
  -H "Authorization: Bearer admin-token"
```

**Respuesta:**
```json
{
  "periodo": "Últimos 14 días",
  "totalCompletadas": 8,
  "promedioDiario": "0.57",
  "estadisticas": [
    {
      "fecha": "2025-12-10",
      "tareasCompletadas": 2,
      "tareas": [
        { "id": 2, "titulo": "Crear API" },
        { "id": 4, "titulo": "Documentación" }
      ]
    }
  ]
}
```

#### GET /api/estadisticas/productividad
Productividad de todos los usuarios (solo admin).

```bash
curl -X GET http://localhost:3000/api/estadisticas/productividad \
  -H "Authorization: Bearer admin-token"
```

**Respuesta:**
```json
{
  "usuarios": [
    {
      "usuarioId": 1,
      "nombre": "Admin",
      "totalTareas": 10,
      "tareasCompletadas": 6,
      "tareasPendientes": 4,
      "tasaCompletado": "60.00%",
      "tiempoPromedioCompletado": "2.50 días",
      "porPrioridad": {
        "alta": 3,
        "media": 5,
        "baja": 2
      }
    }
  ],
  "resumen": {
    "usuarioMasProductivo": { ... },
    "totalTareasGlobal": 15,
    "totalCompletadasGlobal": 9
  }
}
```

---

### Logs del Sistema

#### GET /api/logs
Obtiene los logs del sistema (solo admin).

**Parámetros:**
- `tipo`: INFO/CREATE/UPDATE/DELETE/REQUEST/ERROR
- `limite`: cantidad de logs (1-1000, default: 100)

```bash
# Últimos 50 logs de tipo CREATE
curl -X GET "http://localhost:3000/api/logs?tipo=CREATE&limite=50" \
  -H "Authorization: Bearer admin-token"

# Todos los errores
curl -X GET "http://localhost:3000/api/logs?tipo=ERROR" \
  -H "Authorization: Bearer admin-token"
```

**Respuesta:**
```json
{
  "logs": [
    {
      "timestamp": "2025-12-10T15:30:00.000Z",
      "tipo": "CREATE",
      "usuario": "1 (Admin)",
      "accion": "Crear tarea",
      "detalles": {
        "tareaId": 6,
        "titulo": "Nueva tarea"
      },
      "ip": "localhost"
    }
  ],
  "total": 50,
  "filtros": {
    "tipo": "CREATE",
    "limite": 50
  }
}
```

#### DELETE /api/logs
Limpia todos los logs (solo admin).

```bash
curl -X DELETE http://localhost:3000/api/logs \
  -H "Authorization: Bearer admin-token"
```

---

## 🔍 Ejemplos de Búsqueda Avanzada

### Búsqueda con operador AND
Encuentra tareas que contengan **TODOS** los términos:

```bash
# Buscar tareas que contengan "express" Y "api"
curl -X GET "http://localhost:3000/api/tareas?busqueda_avanzada=express,api&operador=AND" \
  -H "Authorization: Bearer admin-token"

# Resultado: Solo tareas que tengan ambas palabras
```

### Búsqueda con operador OR
Encuentra tareas que contengan **AL MENOS UNO** de los términos:

```bash
# Buscar tareas que contengan "testing" O "documentación"
curl -X GET "http://localhost:3000/api/tareas?busqueda_avanzada=testing,documentación&operador=OR" \
  -H "Authorization: Bearer admin-token"

# Resultado: Tareas que tengan cualquiera de las dos palabras
```

### Combinar búsqueda con filtros

```bash
# Buscar tareas de alta prioridad que contengan "api" O "endpoint"
curl -X GET "http://localhost:3000/api/tareas?busqueda_avanzada=api,endpoint&operador=OR&prioridad=alta" \
  -H "Authorization: Bearer admin-token"
```

---

## 📊 Estructura del Sistema de Logs

Los logs se guardan en `api-logs.log` con el siguiente formato:

```json
{
  "timestamp": "2025-12-10T15:30:00.000Z",
  "tipo": "CREATE",
  "usuario": "1 (Admin)",
  "accion": "Crear tarea",
  "detalles": {
    "tareaId": 6,
    "titulo": "Implementar JWT"
  },
  "ip": "localhost"
}
```

### Tipos de log:
- **INFO**: Consultas y operaciones de lectura
- **CREATE**: Creación de recursos
- **UPDATE**: Actualizaciones
- **DELETE**: Eliminaciones
- **REQUEST**: Todas las peticiones HTTP
- **ERROR**: Errores del sistema

---

## 🛠️ Uso con Postman

1. **Importar como colección:**
   - Visita `http://localhost:3000` para ver la documentación
   - Copia los ejemplos de endpoints

2. **Configurar autenticación:**
   - En cada request, añade header:
   - `Authorization: Bearer admin-token`

3. **Probar búsqueda avanzada:**
   - GET `/api/tareas?busqueda_avanzada=express,testing&operador=OR`

---

## 🧪 Casos de Uso Comunes

### 1. Dashboard de productividad
```bash
# Obtener estadísticas generales
curl -X GET http://localhost:3000/api/estadisticas/general \
  -H "Authorization: Bearer admin-token"

# Ver progreso de últimos 30 días
curl -X GET "http://localhost:3000/api/estadisticas/por-dia?dias=30" \
  -H "Authorization: Bearer admin-token"
```

### 2. Organizar tareas por proyecto
```bash
# Crear categoría para proyecto
curl -X POST http://localhost:3000/api/categorias \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin-token" \
  -d '{"nombre": "Proyecto X", "color": "#FF6B6B"}'

# Crear tarea en esa categoría
curl -X POST http://localhost:3000/api/tareas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer admin-token" \
  -d '{
    "titulo": "Diseñar base de datos",
    "categoriaId": 5,
    "prioridad": "alta"
  }'
```

### 3. Auditoría de cambios
```bash
# Ver todos los cambios (UPDATE)
curl -X GET "http://localhost:3000/api/logs?tipo=UPDATE&limite=100" \
  -H "Authorization: Bearer admin-token"

# Ver eliminaciones
curl -X GET "http://localhost:3000/api/logs?tipo=DELETE" \
  -H "Authorization: Bearer admin-token"
```

---

## ⚠️ Notas Importantes

1. **Autenticación**: Todos los endpoints (excepto `/` y `/auth/login`) requieren el header `Authorization: Bearer {token}`

2. **Permisos**:
   - Solo admin puede ver logs del sistema
   - Solo admin puede ver estadísticas de productividad de todos los usuarios
   - Los usuarios solo ven sus propias tareas

3. **Archivo de logs**: Se crea automáticamente al iniciar el servidor y crece con cada operación

4. **Paginación**: Por defecto se muestran 10 resultados por página, máximo 100

5. **Validaciones**: Todos los datos son validados automáticamente con mensajes de error descriptivos

---

## 🐛 Troubleshooting

### El servidor no inicia
```bash
# Verificar que las dependencias estén instaladas
npm install

# Verificar que los archivos existan
ls errores.js api-rest-extendida.js
```

### Error "Token de autenticación requerido"
```bash
# Asegúrate de incluir el header correcto
-H "Authorization: Bearer admin-token"
```

### No se crean los logs
```bash
# Verificar permisos de escritura en el directorio
ls -la

# El archivo se crea automáticamente si no existe
```

---

## 📝 Licencia

MIT - Proyecto educativo para aprendizaje de APIs REST con Express.