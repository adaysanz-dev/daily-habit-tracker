# Hábitos

Hábitos diarios con rachas, notas, cantidades y temporizador. Funciona en el móvil como una app: se abre desde la pantalla de inicio y también sin internet.

<p><img src="docs/captura-hoy.png" width="260" alt="Pantalla Hoy"> <img src="docs/captura-progreso.png" width="260" alt="Pantalla Progreso"></p>

Las capturas usan datos inventados.

## Instalarla en el iPhone

1. Abre https://adaysanz-dev.github.io/daily-habit-tracker/ en Safari.
2. Pulsa Compartir y después «Añadir a pantalla de inicio».

Los datos se guardan en el propio móvil. **Si borras el icono puedes perderlos**: exporta antes una copia desde Ajustes.

## Qué hay en cada carpeta

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La página, casi vacía: carga lo demás |
| `js/app.js` | Las pantallas y lo que hace cada botón |
| `js/datos.js` | Los datos y los cálculos |
| `js/gestos.js`, `js/emojis.js` | Deslizar y ordenar tarjetas; lista de iconos |
| `js/ajustes.js`, `js/almacen.js`, `js/nube.js` | Ajustes, guardado en el móvil y copia en la nube |
| `js/ui.js`, `js/fechas.js`, `js/cuenta-atras.js`, `js/tema.js` | Piezas comunes |
| `css/base.css` | Estilo común de Hábitos y Gimnasio |
| `css/app.css` | Estilo propio de esta app |
| `service-worker.js` | Permite abrirla sin internet |
| `supabase/schema.sql` | La base de datos de la nube |

Los archivos comunes son iguales en [Gimnasio](https://github.com/adaysanz-dev/registro-gimnasio). Si cambias uno, cópialo en el otro repositorio.

## Hacer cambios

No hay que instalar ni compilar nada. Para probarla en el ordenador: `python -m http.server` y abre http://localhost:8000.

Al publicar, **sube el número de `VERSION` en `service-worker.js`**. Si no, los móviles seguirán con la versión anterior.

## Activar la copia en la nube

1. Crea un proyecto en [Supabase](https://supabase.com) y ejecuta `supabase/schema.sql` en su SQL Editor. Un mismo proyecto sirve para las dos apps.
2. Pon la URL del proyecto y la clave pública (*publishable*) en `js/config.js`. Nunca la clave *secret* ni la *service_role*.
3. En Authentication, añade la dirección de la app a las URL de redirección.
4. Crea tu cuenta desde Ajustes y después desactiva los registros nuevos en Supabase.

## Versión anterior

El código original se puede ver y descargar [aquí](https://github.com/adaysanz-dev/daily-habit-tracker/tree/695be8fceee3e7d2893b2ea0b4b9b7250c024b8e).
