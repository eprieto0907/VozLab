# VozLab
Aplicación educativa para análisis y procesamiento de voz.

## Backend
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API: http://127.0.0.1:8000 · Docs: http://127.0.0.1:8000/docs

## Frontend (otra terminal)
```powershell
cd frontend
npm install
npm run dev
```
Abre http://localhost:5173.

Incluye carga WAV, grabación desde micrófono, forma de onda, FFT, ruido blanco/sinusoidal,
filtros Butterworth pasa-bajas/pasa-altas/pasa-banda, SNR, MSE, RMS, pico,
descarga WAV y restablecimiento. Cada procesamiento parte del audio original.
