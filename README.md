# Simulador de inundación de Formosa

Simulador interactivo de la crecida del río Paraguay en la ciudad de Formosa (Lab-Mec, versión 2.3).

> Simulación no oficial. No usar para decidir en la emergencia. Defensa Civil 103, Prefectura 106.

## Estructura

```
index.html          Página
css/estilos.css     Estilos
js/motor.js         Cálculo de inundación (sin dependencias)
js/app.js           Interfaz, mapa y controles
datos/terreno.js    Terreno, defensas, calles, barrios y lugares
datos/estado.js     Alturas del río y pronóstico
datos/satelite.js   Lista de imágenes satelitales
img/                Logo e imágenes satelitales
```

## Cómo ejecutarlo

En la carpeta del proyecto:

```
python -m http.server 8000
```

Luego abrir http://localhost:8000. Si se abre `index.html` con doble clic, el navegador puede impedir la exportación del mapa a PNG.

## Publicar con GitHub Pages

En el repositorio: Settings, Pages, "Deploy from a branch", rama `main`, carpeta `/ (root)`.

## Fuentes de los datos

- Imágenes: Copernicus Sentinel-2.
- Calles, barrios y defensas: © colaboradores de OpenStreetMap (ODbL).
- Terreno: FABDEM (CC BY-NC-SA 4.0).
- Alturas y pronóstico: INA y Prefectura.

Los datos no se actualizan solos.
