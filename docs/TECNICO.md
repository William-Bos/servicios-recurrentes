<!-- Parte técnica (antigo README). O README.md da raiz é a vitrine para clientes. -->

# Ciclo · Gestión de servicios recurrentes (demo)

Demo navegable de una plataforma para contratar y administrar servicios periódicos (limpieza, climatización, control de plagas, seguridad, extintores…) en empresas con muchas sucursales. **Empresas, personas y montos son ficticios**; los datos viven en el `localStorage` del navegador y la pasarela de pago, la API y los conectores están simulados.

## Qué muestra
- **Multi-organización y sucursales**: dos empresas cliente (Farmacias Del Sol, Café Montaña) con datos aislados; cada sucursal con gerente y presupuesto propio, todo centralizado para la administración.
- **Perfiles** (selector "Ver como"): Administración corporativa, Finanzas, Gerente de sucursal (solo ve su sucursal) y Proveedor (portal propio con órdenes de todas sus empresas cliente).
- **Proveedores** con puntaje (70% cumplimiento real de órdenes + 30% calificación) usado para sugerir el proveedor al contratar.
- **Contratación automatizada**: un servicio se puede replicar en varias sucursales de una vez; cada contrato genera sus órdenes solo según la frecuencia (semanal, quincenal, mensual, bimestral, trimestral).
- **Flujo de aprobación**: todo pasa por Administración; si el costo mensual supera el umbral configurable, también por Finanzas. Muestra el impacto en el presupuesto de la sucursal.
- **Ciclo de la orden**: programada → ejecutada (proveedor informa) → conforme (gerente o automática a los N días) → factura; incidencias, reclamos y reprogramación.
- **Facturas y pagos** con pago en lote por pasarela corporativa (simulada).
- **Panel y reportes**: gasto por mes, por sucursal vs presupuesto, por categoría y proveedor, cumplimiento; exportación CSV.
- **API e integraciones**: endpoints REST con respuesta real de los datos, webhooks (`orden.creada`, `factura.emitida`, `pago.aprobado`…), conectores ERP/contabilidad/SSO.
- Botón **Avanzar 1 día** para ver el sistema trabajar solo.

## Cómo correr
Sin build: abrir `index.html` o servir la carpeta (`npx serve .`). En Vercel: preset *Other*, sin comando de build.

## Estructura
- `js/datos.js`: modelo, reglas de negocio (aprobación, generación de órdenes, conformidad, facturación) y datos iniciales (4 meses de operación simulada con semilla fija).
- `js/app.js`: interfaz por perfil, rutas por hash y acciones.
- `css/app.css`: estilos (responsivo).
- `docs/`: planificación y capturas.
