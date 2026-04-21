import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import './App.css'

const STORAGE_KEYS = {
  insumos: 'depostock-insumos',
  movimientos: 'depostock-movimientos',
  route: 'depostock-route',
}

const ROUTES = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'insumos', label: 'Insumos' },
  { id: 'movimientos', label: 'Movimientos' },
  { id: 'reportes', label: 'Reportes' },
  { id: 'alertas', label: 'Alertas' },
  { id: 'ingresos', label: 'Ingresos' },
]

const DESTINOS = [
  'Depósito Central',
  'Barrio Norte',
  'Yerba Buena',
  'Tafí Viejo',
  'Centro de Producción',
]

const CATEGORIAS = [
  ['materia_prima', 'Materia Prima'],
  ['limpieza', 'Limpieza'],
  ['descartables', 'Descartables'],
  ['bebidas', 'Bebidas'],
  ['alimentos', 'Alimentos'],
  ['otros', 'Otros'],
]

const TODAY = new Date().toISOString().slice(0, 10)

const INITIAL_INSUMOS = [
  { id: createId(), nombre: 'Muzzarella', categoria: 'alimentos', unidad_medida: 'kg', stock_actual: 84, stock_minimo: 35 },
  { id: createId(), nombre: 'Harina 000', categoria: 'materia_prima', unidad_medida: 'kg', stock_actual: 120, stock_minimo: 50 },
  { id: createId(), nombre: 'Salsa de tomate', categoria: 'alimentos', unidad_medida: 'lts', stock_actual: 40, stock_minimo: 18 },
  { id: createId(), nombre: 'Cajas delivery', categoria: 'descartables', unidad_medida: 'un', stock_actual: 290, stock_minimo: 120 },
  { id: createId(), nombre: 'Detergente', categoria: 'limpieza', unidad_medida: 'lts', stock_actual: 8, stock_minimo: 10 },
  { id: createId(), nombre: 'Gaseosa cola', categoria: 'bebidas', unidad_medida: 'un', stock_actual: 64, stock_minimo: 30 },
]

const INITIAL_MOVIMIENTOS = [
  movementFromSeed(INITIAL_INSUMOS[0], 'salida', 12, 'Barrio Norte', 'Reposición semanal', daysAgo(1)),
  movementFromSeed(INITIAL_INSUMOS[1], 'entrada', 30, 'Depósito Central', 'Ingreso proveedor Molino', daysAgo(2)),
  movementFromSeed(INITIAL_INSUMOS[4], 'salida', 3, 'Centro de Producción', 'Uso operativo', daysAgo(4)),
  movementFromSeed(INITIAL_INSUMOS[2], 'salida', 9, 'Yerba Buena', 'Reabastecimiento de salsa', daysAgo(6)),
]

function createId() {
  return Math.random().toString(36).slice(2, 10)
}

function daysAgo(amount) {
  const date = new Date()
  date.setDate(date.getDate() - amount)
  return date.toISOString().slice(0, 10)
}

function movementFromSeed(insumo, tipo, cantidad, destino, observaciones, fecha) {
  return {
    id: createId(),
    insumo_id: insumo.id,
    insumo_nombre: insumo.nombre,
    tipo,
    cantidad,
    destino,
    observaciones,
    fecha,
  }
}

function readStorage(key, fallback) {
  const raw = window.localStorage.getItem(key)
  if (!raw) return fallback

  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function persistStorage(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

function sortByDateDesc(items) {
  return [...items].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
}

function formatDate(date) {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date))
}

function formatMonthDay(date) {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(date))
}

function getCategoryLabel(id) {
  return CATEGORIAS.find(([value]) => value === id)?.[1] ?? id
}

function downloadCsv(insumos) {
  const rows = [
    ['Insumo', 'Categoría', 'Unidad', 'Stock Actual', 'Stock Mínimo', 'Estado'],
    ...insumos.map((item) => [
      item.nombre,
      getCategoryLabel(item.categoria),
      item.unidad_medida,
      item.stock_actual,
      item.stock_minimo,
      item.stock_actual <= item.stock_minimo ? 'BAJO' : 'NORMAL',
    ]),
  ]

  const content = `\uFEFF${rows.map((row) => row.map((value) => `"${value}"`).join(',')).join('\n')}`
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `stock_${TODAY}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

function App() {
  const [route, setRoute] = useState(() => window.localStorage.getItem(STORAGE_KEYS.route) ?? 'dashboard')
  const [insumos, setInsumos] = useState(() => readStorage(STORAGE_KEYS.insumos, INITIAL_INSUMOS))
  const [movimientos, setMovimientos] = useState(() => sortByDateDesc(readStorage(STORAGE_KEYS.movimientos, INITIAL_MOVIMIENTOS)))
  const [insumoDraft, setInsumoDraft] = useState(emptyInsumo())
  const [editingInsumoId, setEditingInsumoId] = useState(null)
  const [movimientoDraft, setMovimientoDraft] = useState(emptyMovimiento())
  const [ingresoDraft, setIngresoDraft] = useState({ insumo_id: '', cantidad: '', fecha: TODAY, observaciones: '' })
  const [insumoSearch, setInsumoSearch] = useState('')
  const [movSearch, setMovSearch] = useState('')
  const [movDestinoFilter, setMovDestinoFilter] = useState('todos')
  const [movTipoFilter, setMovTipoFilter] = useState('todos')

  const deferredInsumoSearch = useDeferredValue(insumoSearch)
  const deferredMovSearch = useDeferredValue(movSearch)

  useEffect(() => {
    persistStorage(STORAGE_KEYS.insumos, insumos)
  }, [insumos])

  useEffect(() => {
    persistStorage(STORAGE_KEYS.movimientos, movimientos)
  }, [movimientos])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.route, route)
  }, [route])

  const lowStockItems = useMemo(
    () => insumos.filter((item) => Number(item.stock_actual) <= Number(item.stock_minimo || 0)),
    [insumos],
  )

  const filteredInsumos = useMemo(() => {
    const term = deferredInsumoSearch.trim().toLowerCase()
    return [...insumos]
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .filter((item) => {
        if (!term) return true
        return [item.nombre, item.categoria, item.unidad_medida].some((value) =>
          String(value).toLowerCase().includes(term),
        )
      })
  }, [deferredInsumoSearch, insumos])

  const filteredMovimientos = useMemo(() => {
    const term = deferredMovSearch.trim().toLowerCase()
    return movimientos.filter((item) => {
      const matchesTerm = !term || [item.insumo_nombre, item.destino, item.observaciones].some((value) =>
        String(value || '').toLowerCase().includes(term),
      )
      const matchesDestino = movDestinoFilter === 'todos' || item.destino === movDestinoFilter
      const matchesTipo = movTipoFilter === 'todos' || item.tipo === movTipoFilter
      return matchesTerm && matchesDestino && matchesTipo
    })
  }, [deferredMovSearch, movDestinoFilter, movTipoFilter, movimientos])

  const dashboardStats = useMemo(() => {
    const entradas = movimientos.filter((item) => item.tipo === 'entrada')
    const salidas = movimientos.filter((item) => item.tipo === 'salida')
    const totalStock = insumos.reduce((acc, item) => acc + Number(item.stock_actual || 0), 0)

    return {
      totalInsumos: insumos.length,
      totalStock,
      movimientos: movimientos.length,
      alertas: lowStockItems.length,
      entradasHoy: entradas.filter((item) => item.fecha === TODAY).length,
      salidasHoy: salidas.filter((item) => item.fecha === TODAY).length,
    }
  }, [insumos, lowStockItems.length, movimientos])

  const reportRows = useMemo(() => {
    const monthAgo = new Date()
    monthAgo.setDate(monthAgo.getDate() - 28)

    return insumos
      .map((item) => {
        const entradas = movimientos
          .filter((mov) => mov.insumo_id === item.id && mov.tipo === 'entrada' && new Date(mov.fecha) >= monthAgo)
          .reduce((acc, mov) => acc + Number(mov.cantidad || 0), 0) / 4

        const salidas = movimientos
          .filter((mov) => mov.insumo_id === item.id && mov.tipo === 'salida' && new Date(mov.fecha) >= monthAgo)
          .reduce((acc, mov) => acc + Number(mov.cantidad || 0), 0) / 4

        return {
          id: item.id,
          nombre: item.nombre,
          unidad: item.unidad_medida,
          stock_actual: Number(item.stock_actual || 0),
          compra_semanal: roundOne(entradas),
          consumo_semanal: roundOne(salidas),
          semanas_restantes: salidas > 0 ? roundOne(Number(item.stock_actual || 0) / salidas) : '∞',
        }
      })
      .sort((a, b) => b.consumo_semanal - a.consumo_semanal)
  }, [insumos, movimientos])

  const topConsumption = reportRows.filter((item) => item.consumo_semanal > 0).slice(0, 8)

  function emptyInsumo() {
    return {
      nombre: '',
      categoria: 'materia_prima',
      unidad_medida: 'kg',
      stock_actual: '',
      stock_minimo: '',
    }
  }

  function emptyMovimiento() {
    return {
      insumo_id: '',
      tipo: 'salida',
      cantidad: '',
      destino: 'Barrio Norte',
      observaciones: '',
      fecha: TODAY,
    }
  }

  function upsertInsumo(event) {
    event.preventDefault()

    const payload = {
      id: editingInsumoId ?? createId(),
      nombre: insumoDraft.nombre.trim(),
      categoria: insumoDraft.categoria,
      unidad_medida: insumoDraft.unidad_medida.trim(),
      stock_actual: Number(insumoDraft.stock_actual || 0),
      stock_minimo: Number(insumoDraft.stock_minimo || 0),
    }

    if (!payload.nombre || !payload.unidad_medida) return

    setInsumos((current) => {
      if (editingInsumoId) {
        return current.map((item) => (item.id === editingInsumoId ? payload : item))
      }

      return [...current, payload]
    })

    setInsumoDraft(emptyInsumo())
    setEditingInsumoId(null)
  }

  function editInsumo(insumo) {
    setEditingInsumoId(insumo.id)
    setInsumoDraft({
      nombre: insumo.nombre,
      categoria: insumo.categoria,
      unidad_medida: insumo.unidad_medida,
      stock_actual: String(insumo.stock_actual),
      stock_minimo: String(insumo.stock_minimo),
    })
    setRoute('insumos')
  }

  function removeInsumo(insumoId) {
    setInsumos((current) => current.filter((item) => item.id !== insumoId))
    setMovimientos((current) => current.filter((item) => item.insumo_id !== insumoId))
  }

  function registerMovimiento(event) {
    event.preventDefault()

    const insumo = insumos.find((item) => item.id === movimientoDraft.insumo_id)
    const cantidad = Number(movimientoDraft.cantidad)
    if (!insumo || !cantidad) return

    setMovimientos((current) =>
      sortByDateDesc([
        {
          id: createId(),
          insumo_id: insumo.id,
          insumo_nombre: insumo.nombre,
          tipo: movimientoDraft.tipo,
          cantidad,
          destino: movimientoDraft.destino,
          observaciones: movimientoDraft.observaciones,
          fecha: movimientoDraft.fecha,
        },
        ...current,
      ]),
    )

    setInsumos((current) =>
      current.map((item) =>
        item.id !== insumo.id
          ? item
          : {
              ...item,
              stock_actual:
                movimientoDraft.tipo === 'entrada'
                  ? Number(item.stock_actual) + cantidad
                  : Math.max(0, Number(item.stock_actual) - cantidad),
            },
      ),
    )

    setMovimientoDraft(emptyMovimiento())
  }

  function deleteMovimiento(movimientoId) {
    const movimiento = movimientos.find((item) => item.id === movimientoId)
    if (!movimiento) return

    setMovimientos((current) => current.filter((item) => item.id !== movimientoId))
    setInsumos((current) =>
      current.map((item) => {
        if (item.id !== movimiento.insumo_id) return item

        return {
          ...item,
          stock_actual:
            movimiento.tipo === 'entrada'
              ? Math.max(0, Number(item.stock_actual) - Number(movimiento.cantidad))
              : Number(item.stock_actual) + Number(movimiento.cantidad),
        }
      }),
    )
  }

  function registerIngreso(event) {
    event.preventDefault()

    const insumo = insumos.find((item) => item.id === ingresoDraft.insumo_id)
    const cantidad = Number(ingresoDraft.cantidad)
    if (!insumo || !cantidad) return

    setMovimientos((current) =>
      sortByDateDesc([
        {
          id: createId(),
          insumo_id: insumo.id,
          insumo_nombre: insumo.nombre,
          tipo: 'entrada',
          cantidad,
          destino: 'Depósito Central',
          observaciones: ingresoDraft.observaciones,
          fecha: ingresoDraft.fecha,
        },
        ...current,
      ]),
    )

    setInsumos((current) =>
      current.map((item) =>
        item.id === insumo.id ? { ...item, stock_actual: Number(item.stock_actual) + cantidad } : item,
      ),
    )

    setIngresoDraft({ insumo_id: '', cantidad: '', fecha: TODAY, observaciones: '' })
  }

  function resetDemo() {
    setInsumos(INITIAL_INSUMOS)
    setMovimientos(sortByDateDesc(INITIAL_MOVIMIENTOS))
    setInsumoDraft(emptyInsumo())
    setMovimientoDraft(emptyMovimiento())
    setIngresoDraft({ insumo_id: '', cantidad: '', fecha: TODAY, observaciones: '' })
    setEditingInsumoId(null)
  }

  const content = {
    dashboard: (
      <DashboardSection
        stats={dashboardStats}
        lowStockItems={lowStockItems}
        recentMovements={movimientos.slice(0, 6)}
        topConsumption={topConsumption}
      />
    ),
    insumos: (
      <InsumosSection
        draft={insumoDraft}
        editingId={editingInsumoId}
        insumos={filteredInsumos}
        onChange={setInsumoDraft}
        onDelete={removeInsumo}
        onEdit={editInsumo}
        onSearch={setInsumoSearch}
        onSubmit={upsertInsumo}
        search={insumoSearch}
      />
    ),
    movimientos: (
      <MovimientosSection
        draft={movimientoDraft}
        filters={{ search: movSearch, destino: movDestinoFilter, tipo: movTipoFilter }}
        insumos={insumos}
        movimientos={filteredMovimientos}
        onChange={setMovimientoDraft}
        onDelete={deleteMovimiento}
        onFilterChange={{ search: setMovSearch, destino: setMovDestinoFilter, tipo: setMovTipoFilter }}
        onSubmit={registerMovimiento}
      />
    ),
    reportes: (
      <ReportesSection
        rows={reportRows}
        topConsumption={topConsumption}
        onExport={() => downloadCsv(insumos)}
      />
    ),
    alertas: <AlertasSection items={lowStockItems} normalItems={insumos.filter((item) => !lowStockItems.includes(item))} />,
    ingresos: (
      <IngresosSection
        draft={ingresoDraft}
        insumos={insumos}
        ingresos={movimientos.filter((item) => item.tipo === 'entrada' && item.destino === 'Depósito Central').slice(0, 12)}
        onChange={setIngresoDraft}
        onSubmit={registerIngreso}
      />
    ),
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">DS</div>
          <div>
            <p className="eyebrow">Migración propia</p>
            <h1>DepoStock</h1>
          </div>
        </div>

        <nav className="nav">
          {ROUTES.map((item) => (
            <button
              key={item.id}
              className={`nav-link ${route === item.id ? 'is-active' : ''}`}
              onClick={() => setRoute(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-card">
          <p className="eyebrow">Estado</p>
          <strong>{dashboardStats.alertas} alertas activas</strong>
          <span>{dashboardStats.movimientos} movimientos guardados localmente</span>
        </div>

        <button className="secondary-button full-width" onClick={resetDemo} type="button">
          Reiniciar demo
        </button>
      </aside>

      <main className="main">
        <header className="hero-panel">
          <div>
            <p className="eyebrow">Sistema de inventario propio</p>
            <h2>Reconstrucción inicial fuera de Base44</h2>
            <p className="hero-copy">
              Esta versión ya funciona con datos persistidos en tu navegador y queda lista para seguir migrando a GitHub
              y Firebase.
            </p>
          </div>

          <div className="hero-metrics">
            <MetricCard label="Insumos" value={dashboardStats.totalInsumos} />
            <MetricCard label="Stock total" value={dashboardStats.totalStock} />
            <MetricCard label="Entradas hoy" value={dashboardStats.entradasHoy} />
          </div>
        </header>

        {content[route]}
      </main>
    </div>
  )
}

function DashboardSection({ stats, lowStockItems, recentMovements, topConsumption }) {
  return (
    <section className="section-stack">
      <div className="section-grid three">
        <InfoPanel title="Stock operativo" text="Visión rápida del depósito y de la actividad diaria.">
          <div className="stat-grid">
            <MetricCard label="Stock total" value={stats.totalStock} />
            <MetricCard label="Movimientos" value={stats.movimientos} />
            <MetricCard label="Salidas hoy" value={stats.salidasHoy} />
            <MetricCard label="Alertas" value={stats.alertas} tone="danger" />
          </div>
        </InfoPanel>

        <InfoPanel title="Reposición urgente" text="Insumos que ya tocaron el mínimo configurado.">
          {lowStockItems.length === 0 ? (
            <EmptyState title="Todo en orden" text="No hay insumos comprometidos en este momento." />
          ) : (
            <div className="mini-list">
              {lowStockItems.slice(0, 4).map((item) => (
                <article className="mini-item" key={item.id}>
                  <div>
                    <strong>{item.nombre}</strong>
                    <span>{getCategoryLabel(item.categoria)}</span>
                  </div>
                  <b>{item.stock_actual}</b>
                </article>
              ))}
            </div>
          )}
        </InfoPanel>

        <InfoPanel title="Consumo semanal" text="Estimación en base a los últimos movimientos.">
          {topConsumption.length === 0 ? (
            <EmptyState title="Sin datos" text="A medida que registres salidas, acá aparecerá la demanda." />
          ) : (
            <div className="bars">
              {topConsumption.slice(0, 5).map((item) => (
                <div className="bar-row" key={item.id}>
                  <div className="bar-label">
                    <span>{item.nombre}</span>
                    <strong>{item.consumo_semanal}</strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${Math.max(18, item.consumo_semanal * 8)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </InfoPanel>
      </div>

      <InfoPanel title="Actividad reciente" text="Últimos movimientos registrados en el sistema.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Insumo</th>
                <th>Tipo</th>
                <th>Destino</th>
                <th>Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {recentMovements.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.fecha)}</td>
                  <td>{item.insumo_nombre}</td>
                  <td>
                    <span className={`pill ${item.tipo}`}>{item.tipo === 'entrada' ? 'Entrada' : 'Salida'}</span>
                  </td>
                  <td>{item.destino}</td>
                  <td>{item.cantidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InfoPanel>
    </section>
  )
}

function InsumosSection({ draft, editingId, insumos, onChange, onDelete, onEdit, onSearch, onSubmit, search }) {
  return (
    <section className="section-grid split">
      <InfoPanel title={editingId ? 'Editar insumo' : 'Nuevo insumo'} text="Mantené actualizado el maestro de stock.">
        <form className="form-grid" onSubmit={onSubmit}>
          <label>
            <span>Nombre</span>
            <input value={draft.nombre} onChange={(event) => onChange({ ...draft, nombre: event.target.value })} required />
          </label>

          <label>
            <span>Categoría</span>
            <select value={draft.categoria} onChange={(event) => onChange({ ...draft, categoria: event.target.value })}>
              {CATEGORIAS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Unidad</span>
            <input value={draft.unidad_medida} onChange={(event) => onChange({ ...draft, unidad_medida: event.target.value })} />
          </label>

          <label>
            <span>Stock actual</span>
            <input
              min="0"
              step="any"
              type="number"
              value={draft.stock_actual}
              onChange={(event) => onChange({ ...draft, stock_actual: event.target.value })}
            />
          </label>

          <label>
            <span>Stock mínimo</span>
            <input
              min="0"
              step="any"
              type="number"
              value={draft.stock_minimo}
              onChange={(event) => onChange({ ...draft, stock_minimo: event.target.value })}
            />
          </label>

          <button className="primary-button" type="submit">
            {editingId ? 'Guardar cambios' : 'Agregar insumo'}
          </button>
        </form>
      </InfoPanel>

      <InfoPanel title="Listado de insumos" text="Buscá, editá y revisá el estado de cada insumo.">
        <div className="toolbar">
          <input placeholder="Buscar por nombre o categoría..." value={search} onChange={(event) => onSearch(event.target.value)} />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Categoría</th>
                <th>Unidad</th>
                <th>Stock</th>
                <th>Mínimo</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {insumos.map((item) => (
                <tr key={item.id}>
                  <td>{item.nombre}</td>
                  <td>{getCategoryLabel(item.categoria)}</td>
                  <td>{item.unidad_medida}</td>
                  <td>{item.stock_actual}</td>
                  <td>{item.stock_minimo}</td>
                  <td>
                    <span className={`pill ${item.stock_actual <= item.stock_minimo ? 'danger' : 'success'}`}>
                      {item.stock_actual <= item.stock_minimo ? 'Bajo' : 'Normal'}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="text-button" onClick={() => onEdit(item)} type="button">
                      Editar
                    </button>
                    <button className="text-button danger" onClick={() => onDelete(item.id)} type="button">
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InfoPanel>
    </section>
  )
}

function MovimientosSection({ draft, filters, insumos, movimientos, onChange, onDelete, onFilterChange, onSubmit }) {
  return (
    <section className="section-stack">
      <InfoPanel title="Nuevo movimiento" text="Registrá entradas y salidas hacia los distintos destinos.">
        <form className="form-grid form-grid-wide" onSubmit={onSubmit}>
          <label>
            <span>Fecha</span>
            <input type="date" value={draft.fecha} onChange={(event) => onChange({ ...draft, fecha: event.target.value })} />
          </label>

          <label>
            <span>Insumo</span>
            <select value={draft.insumo_id} onChange={(event) => onChange({ ...draft, insumo_id: event.target.value })}>
              <option value="">Seleccioná un insumo</option>
              {insumos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre} - stock {item.stock_actual} {item.unidad_medida}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Tipo</span>
            <select value={draft.tipo} onChange={(event) => onChange({ ...draft, tipo: event.target.value })}>
              <option value="salida">Salida</option>
              <option value="entrada">Entrada</option>
            </select>
          </label>

          <label>
            <span>Cantidad</span>
            <input
              min="0.01"
              step="any"
              type="number"
              value={draft.cantidad}
              onChange={(event) => onChange({ ...draft, cantidad: event.target.value })}
            />
          </label>

          <label>
            <span>Destino</span>
            <select value={draft.destino} onChange={(event) => onChange({ ...draft, destino: event.target.value })}>
              {DESTINOS.map((destino) => (
                <option key={destino} value={destino}>
                  {destino}
                </option>
              ))}
            </select>
          </label>

          <label className="wide">
            <span>Observaciones</span>
            <input value={draft.observaciones} onChange={(event) => onChange({ ...draft, observaciones: event.target.value })} />
          </label>

          <button className="primary-button" type="submit">
            Registrar movimiento
          </button>
        </form>
      </InfoPanel>

      <InfoPanel title="Historial" text="Filtrá por insumo, destino o tipo de movimiento.">
        <div className="toolbar toolbar-three">
          <input
            placeholder="Buscar por insumo..."
            value={filters.search}
            onChange={(event) => onFilterChange.search(event.target.value)}
          />
          <select value={filters.destino} onChange={(event) => onFilterChange.destino(event.target.value)}>
            <option value="todos">Todos los destinos</option>
            {DESTINOS.map((destino) => (
              <option key={destino} value={destino}>
                {destino}
              </option>
            ))}
          </select>
          <select value={filters.tipo} onChange={(event) => onFilterChange.tipo(event.target.value)}>
            <option value="todos">Todos los tipos</option>
            <option value="entrada">Entradas</option>
            <option value="salida">Salidas</option>
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Insumo</th>
                <th>Tipo</th>
                <th>Cantidad</th>
                <th>Destino</th>
                <th>Obs.</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {movimientos.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.fecha)}</td>
                  <td>{item.insumo_nombre}</td>
                  <td>
                    <span className={`pill ${item.tipo}`}>{item.tipo === 'entrada' ? 'Entrada' : 'Salida'}</span>
                  </td>
                  <td>{item.cantidad}</td>
                  <td>{item.destino}</td>
                  <td>{item.observaciones || '-'}</td>
                  <td className="actions">
                    <button className="text-button danger" onClick={() => onDelete(item.id)} type="button">
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InfoPanel>
    </section>
  )
}

function ReportesSection({ rows, topConsumption, onExport }) {
  return (
    <section className="section-stack">
      <InfoPanel title="Reportes" text="Estimaciones de compra y consumo semanal con exportación a CSV.">
        <div className="toolbar end">
          <button className="secondary-button" onClick={onExport} type="button">
            Exportar stock
          </button>
        </div>

        <div className="section-grid two">
          <div className="subpanel">
            <h3>Top consumo semanal</h3>
            <div className="bars">
              {topConsumption.length === 0 ? (
                <EmptyState title="Sin consumo registrado" text="Todavía no hay salidas suficientes para estimar demanda." />
              ) : (
                topConsumption.map((item) => (
                  <div className="bar-row" key={item.id}>
                    <div className="bar-label">
                      <span>{item.nombre}</span>
                      <strong>{item.consumo_semanal}</strong>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill amber" style={{ width: `${Math.max(16, item.consumo_semanal * 8)}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="subpanel">
            <h3>Resumen mensual</h3>
            <div className="summary-grid">
              <MetricCard label="Items analizados" value={rows.length} />
              <MetricCard label="Con demanda" value={rows.filter((item) => item.consumo_semanal > 0).length} />
              <MetricCard label="Con menos de 2 semanas" value={rows.filter((item) => item.semanas_restantes !== '∞' && item.semanas_restantes < 2).length} tone="danger" />
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Unidad</th>
                <th>Stock actual</th>
                <th>Compra/Sem</th>
                <th>Consumo/Sem</th>
                <th>Semanas Rest.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td>{item.nombre}</td>
                  <td>{item.unidad}</td>
                  <td>{item.stock_actual}</td>
                  <td>{item.compra_semanal}</td>
                  <td>{item.consumo_semanal}</td>
                  <td>
                    <span className={item.semanas_restantes !== '∞' && item.semanas_restantes < 2 ? 'text-danger' : ''}>
                      {item.semanas_restantes}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InfoPanel>
    </section>
  )
}

function AlertasSection({ items, normalItems }) {
  return (
    <section className="section-stack">
      <InfoPanel title="Alertas de stock" text="Detección de insumos que necesitan reposición.">
        {items.length === 0 ? (
          <EmptyState title="Todo en orden" text="No hay insumos con stock bajo en este momento." />
        ) : (
          <div className="cards-grid">
            {items.map((item) => {
              const percentage = item.stock_minimo > 0 ? Math.round((item.stock_actual / item.stock_minimo) * 100) : 0
              return (
                <article className="alert-card" key={item.id}>
                  <div className="alert-header">
                    <div>
                      <h3>{item.nombre}</h3>
                      <span>{getCategoryLabel(item.categoria)}</span>
                    </div>
                    <span className="pill danger">Stock bajo</span>
                  </div>
                  <div className="alert-values">
                    <p>Actual: {item.stock_actual} {item.unidad_medida}</p>
                    <p>Mínimo: {item.stock_minimo} {item.unidad_medida}</p>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill danger" style={{ width: `${Math.min(100, percentage)}%` }} />
                  </div>
                  <small>{percentage}% del mínimo</small>
                </article>
              )
            })}
          </div>
        )}
      </InfoPanel>

      <InfoPanel title="Stock normal" text="Insumos sin urgencia de reposición.">
        <div className="cards-grid compact">
          {normalItems.map((item) => (
            <article className="mini-card" key={item.id}>
              <strong>{item.nombre}</strong>
              <span>{item.stock_actual} {item.unidad_medida}</span>
            </article>
          ))}
        </div>
      </InfoPanel>
    </section>
  )
}

function IngresosSection({ draft, insumos, ingresos, onChange, onSubmit }) {
  const selectedInsumo = insumos.find((item) => item.id === draft.insumo_id)
  const projectedStock = selectedInsumo ? Number(selectedInsumo.stock_actual) + Number(draft.cantidad || 0) : null

  return (
    <section className="section-grid split">
      <InfoPanel title="Ingreso de mercadería" text="Registrá entradas directas al depósito central.">
        <form className="form-grid" onSubmit={onSubmit}>
          <label>
            <span>Fecha</span>
            <input type="date" value={draft.fecha} onChange={(event) => onChange({ ...draft, fecha: event.target.value })} />
          </label>

          <label>
            <span>Insumo</span>
            <select value={draft.insumo_id} onChange={(event) => onChange({ ...draft, insumo_id: event.target.value })}>
              <option value="">Seleccioná un insumo</option>
              {insumos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre} - stock {item.stock_actual} {item.unidad_medida}
                </option>
              ))}
            </select>
          </label>

          {selectedInsumo ? (
            <div className="note">
              <span>Stock actual</span>
              <strong>
                {selectedInsumo.stock_actual} {selectedInsumo.unidad_medida}
              </strong>
            </div>
          ) : null}

          <label>
            <span>Cantidad a ingresar</span>
            <input
              min="0.01"
              step="any"
              type="number"
              value={draft.cantidad}
              onChange={(event) => onChange({ ...draft, cantidad: event.target.value })}
            />
          </label>

          {selectedInsumo && draft.cantidad ? (
            <div className="note success">
              <span>Nuevo stock proyectado</span>
              <strong>
                {projectedStock} {selectedInsumo.unidad_medida}
              </strong>
            </div>
          ) : null}

          <label className="wide">
            <span>Observaciones</span>
            <input value={draft.observaciones} onChange={(event) => onChange({ ...draft, observaciones: event.target.value })} />
          </label>

          <button className="primary-button" type="submit">
            Confirmar ingreso
          </button>
        </form>
      </InfoPanel>

      <InfoPanel title="Historial de ingresos" text="Últimas entradas registradas en depósito central.">
        <div className="timeline">
          {ingresos.length === 0 ? (
            <EmptyState title="Sin ingresos aún" text="Los nuevos ingresos aparecerán en esta lista." />
          ) : (
            ingresos.map((item) => (
              <article className="timeline-item" key={item.id}>
                <div className="timeline-date">{formatMonthDay(item.fecha)}</div>
                <div>
                  <strong>{item.insumo_nombre}</strong>
                  <p>{item.observaciones || 'Ingreso sin observaciones'}</p>
                </div>
                <b>+{item.cantidad}</b>
              </article>
            ))
          )}
        </div>
      </InfoPanel>
    </section>
  )
}

function MetricCard({ label, value, tone = 'default' }) {
  return (
    <article className={`metric-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  )
}

function InfoPanel({ children, text, title }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function EmptyState({ title, text }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  )
}

function roundOne(number) {
  return Math.round(number * 10) / 10
}

export default App
