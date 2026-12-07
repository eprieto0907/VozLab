
# VozLab

Aplicación web académica para adquirir, analizar y reducir ruido en señales de voz.

## Tecnologías

### Frontend
- React
- TypeScript
- Vite
- Plotly.js
- Web Audio API

### Backend
- Python
- FastAPI
- NumPy
- SciPy
- SoundFile

## Funcionalidades

1. Carga de archivos WAV.
2. Grabación de voz mediante el micrófono.
3. Visualización de señales en el dominio temporal.
4. Transformada rápida de Fourier (FFT).
5. Generación de ruido blanco y sinusoidal.
6. Filtros pasa-bajas, pasa-altas y pasa-banda.
7. Cálculo de SNR y MSE cuando existe una referencia limpia.
8. Descarga del audio procesado.

## Instalación

### Backend

```powershell
cd backend

py -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

pip install -r requirements.txt
```

Iniciar:

```powershell
uvicorn app.main:app --reload
```

### Frontend

Abrir otra terminal:

```powershell
cd frontend

npm install

npm run dev
```

## Direcciones

- Aplicación: http://localhost:5173
- API: http://127.0.0.1:8000
- Documentación API: http://127.0.0.1:8000/docs

## Formato de audio

Primera versión: WAV PCM, mono o estéreo, hasta 30 MB.

La grabación del navegador se convierte a WAV antes de enviarse al backend.

## Consideración sobre las métricas

La SNR y el MSE necesitan una señal de referencia limpia.

Cuando VozLab agrega ruido a una señal, conserva esa referencia para calcular las métricas.

Cuando se carga una grabación externa sin referencia limpia, las métricas se muestran como no disponibles.
