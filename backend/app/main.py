
import io
import uuid
from typing import Literal

import numpy as np
import soundfile as sf

from scipy import signal
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field


app = FastAPI(title="VozLab API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

SESSIONS = {}


# ============================================================
# CONFIGURACION
# ============================================================

class ProcessConfig(BaseModel):
    noise_type: Literal["none", "white", "sinusoidal"] = "none"
    noise_level: float = Field(0.25, ge=0, le=1)
    noise_frequency: float = Field(440, gt=0, le=20000)

    filter_type: Literal["none", "lowpass", "highpass", "bandpass"] = "none"
    low_cut: float = Field(200, gt=0, le=96000)
    high_cut: float = Field(3400, gt=0, le=96000)
    filter_order: int = Field(4, ge=1, le=10)


# ============================================================
# FUNCIONES AUXILIARES
# ============================================================

def mono(x):
    x = np.asarray(x, dtype=np.float64)

    if x.ndim == 2:
        x = x.mean(axis=1)

    if x.ndim != 1 or not len(x):
        raise ValueError("Audio vacio o formato no valido.")

    return x


def metrics(original, processed):
    n = min(len(original), len(processed))

    original = original[:n]
    processed = processed[:n]

    mse = float(np.mean((original - processed) ** 2))
    power = float(np.mean(original ** 2))

    snr = (
        None
        if mse <= 1e-15 or power <= 1e-15
        else float(10 * np.log10(power / mse))
    )

    return {
        "snr_db": snr,
        "mse": mse,
        "rms": float(np.sqrt(np.mean(processed ** 2))),
        "peak": float(np.max(np.abs(processed)))
    }


def analysis(x, fs):
    n = len(x)
    step = max(1, n // 5000)

    time = (np.arange(0, n, step) / fs).tolist()
    waveform = x[::step].astype(float).tolist()

    spectrum = np.fft.rfft(x * np.hanning(n))
    frequencies = np.fft.rfftfreq(n, 1 / fs)

    spectrum_db = 20 * np.log10(
        np.maximum(np.abs(spectrum), 1e-12)
    )

    indexes = np.flatnonzero(frequencies <= min(10000, fs / 2))
    indexes = indexes[::max(1, len(indexes) // 4000)]

    return {
        "time": time,
        "waveform": waveform,
        "frequencies": frequencies[indexes].tolist(),
        "spectrum_db": spectrum_db[indexes].tolist()
    }


def audio_info(aid, session, audio):
    """Construye una respuesta compatible con AudioInfo del frontend."""

    fs = session["fs"]

    return {
        "audio_id": aid,
        "filename": session["filename"],
        "sample_rate": fs,
        "duration": len(audio) / fs,
        "samples": len(audio),
        "analysis": analysis(audio, fs),
        "metrics": metrics(session["original"], audio)
    }


def wav_bytes(x, fs):
    buffer = io.BytesIO()

    sf.write(
        buffer,
        np.clip(x, -1, 1),
        fs,
        format="WAV",
        subtype="PCM_16"
    )

    return buffer.getvalue()


# ============================================================
# PROCESAMIENTO DE RUIDO
# ============================================================

def apply_noise(original, fs, config):
    """Aplica ruido sobre la señal original."""

    y = original.copy()

    if config.noise_type == "white":

        if config.noise_level > 0:
            noise = np.random.default_rng().normal(
                0,
                config.noise_level * max(np.std(y), 1e-8),
                len(y)
            )

            y += noise

    elif config.noise_type == "sinusoidal":

        if config.noise_frequency >= fs / 2:
            raise ValueError(
                "La frecuencia del ruido sinusoidal debe ser "
                "menor que la mitad de la frecuencia de muestreo."
            )

        if config.noise_level > 0:
            t = np.arange(len(y)) / fs

            noise = (
                config.noise_level
                * max(np.max(np.abs(y)), 1e-8)
                * np.sin(2 * np.pi * config.noise_frequency * t)
            )

            y += noise

    elif config.noise_type != "none":
        raise ValueError("Tipo de ruido no valido.")

    return np.nan_to_num(y)


# ============================================================
# PROCESAMIENTO DE FILTROS
# ============================================================

def apply_filter(audio, fs, config):
    """Aplica un filtro sobre la señal recibida."""

    y = audio.copy()
    nyquist = fs / 2

    if config.filter_type == "none":
        return y

    if config.filter_type == "lowpass":

        if not 0 < config.high_cut < nyquist:
            raise ValueError(
                f"La frecuencia superior debe ser menor que {nyquist:g} Hz."
            )

        sos = signal.butter(
            config.filter_order,
            config.high_cut,
            btype="lowpass",
            fs=fs,
            output="sos"
        )

    elif config.filter_type == "highpass":

        if not 0 < config.low_cut < nyquist:
            raise ValueError(
                f"La frecuencia inferior debe ser menor que {nyquist:g} Hz."
            )

        sos = signal.butter(
            config.filter_order,
            config.low_cut,
            btype="highpass",
            fs=fs,
            output="sos"
        )

    elif config.filter_type == "bandpass":

        if not 0 < config.low_cut < config.high_cut < nyquist:
            raise ValueError(
                f"Debe cumplirse 0 < frecuencia inferior < "
                f"frecuencia superior < {nyquist:g} Hz."
            )

        sos = signal.butter(
            config.filter_order,
            [config.low_cut, config.high_cut],
            btype="bandpass",
            fs=fs,
            output="sos"
        )

    else:
        raise ValueError("Tipo de filtro no valido.")

    try:
        y = signal.sosfiltfilt(sos, y)

    except ValueError:
        # Alternativa para señales demasiado cortas.
        y = signal.sosfilt(sos, y)

    return np.nan_to_num(y)


# ============================================================
# ENDPOINTS
# ============================================================

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "VozLab API"
    }


# ------------------------------------------------------------
# CARGAR AUDIO
# ------------------------------------------------------------

@app.post("/api/audio")
async def upload(file: UploadFile = File(...)):

    if not file.filename or not file.filename.lower().endswith(".wav"):
        raise HTTPException(400, "Carga un archivo WAV.")

    try:
        content = await file.read()

        x, fs = sf.read(
            io.BytesIO(content),
            dtype="float64",
            always_2d=False
        )

        x = mono(x)

    except Exception as e:
        raise HTTPException(
            400,
            f"No se pudo leer el WAV: {e}"
        )

    if not 4000 <= fs <= 192000:
        raise HTTPException(
            400,
            "Frecuencia de muestreo fuera del rango 4000-192000 Hz."
        )

    if len(x) < 16:
        raise HTTPException(400, "Audio demasiado corto.")

    aid = str(uuid.uuid4())

    original = x.copy()

    SESSIONS[aid] = {
        "filename": file.filename,
        "original": original.copy(),
        "noisy": original.copy(),
        "processed": original.copy(),
        "fs": int(fs)
    }

    return audio_info(aid, SESSIONS[aid], original)


# ------------------------------------------------------------
# APLICAR RUIDO
# ------------------------------------------------------------

@app.post("/api/audio/{aid}/noise")
def apply_noise_endpoint(aid: str, config: ProcessConfig):

    session = SESSIONS.get(aid)

    if not session:
        raise HTTPException(404, "Sesion no encontrada.")

    try:
        # El ruido siempre parte de la señal original.
        y = apply_noise(
            session["original"],
            session["fs"],
            config
        )

        session["noisy"] = y.copy()
        session["processed"] = y.copy()

        return audio_info(aid, session, y)

    except ValueError as e:
        raise HTTPException(400, str(e))


# ------------------------------------------------------------
# APLICAR FILTRO
# ------------------------------------------------------------

@app.post("/api/audio/{aid}/filter")
def apply_filter_endpoint(aid: str, config: ProcessConfig):

    session = SESSIONS.get(aid)

    if not session:
        raise HTTPException(404, "Sesion no encontrada.")

    try:
        # El filtro trabaja sobre la señal actual:
        # con ruido si se agrego, o limpia si no se agrego.
        y = apply_filter(
            session["processed"],
            session["fs"],
            config
        )

        session["processed"] = y.copy()

        return audio_info(aid, session, y)

    except ValueError as e:
        raise HTTPException(400, str(e))


# ------------------------------------------------------------
# RESTABLECER AUDIO ORIGINAL
# ------------------------------------------------------------

@app.post("/api/audio/{aid}/reset")
def reset(aid: str):

    session = SESSIONS.get(aid)

    if not session:
        raise HTTPException(404, "Sesion no encontrada.")

    original = session["original"].copy()

    # Restaurar todas las versiones de la señal.
    session["noisy"] = original.copy()
    session["processed"] = original.copy()

    return audio_info(aid, session, original)


# ------------------------------------------------------------
# DESCARGAR AUDIO PROCESADO
# ------------------------------------------------------------

@app.get("/api/audio/{aid}/download")
def download(aid: str):

    session = SESSIONS.get(aid)

    if not session:
        raise HTTPException(404, "Sesion no encontrada.")

    return Response(
        wav_bytes(session["processed"], session["fs"]),
        media_type="audio/wav",
        headers={
            "Content-Disposition":
                'attachment; filename="vozlab_procesado.wav"'
        }
    )


# ------------------------------------------------------------
# REPRODUCIR AUDIO PROCESADO
# ------------------------------------------------------------

@app.get("/api/audio/{aid}/stream")
def stream_audio(aid: str):

    session = SESSIONS.get(aid)

    if not session:
        raise HTTPException(
            404,
            "Sesion no encontrada. Vuelve a cargar el WAV."
        )

    return Response(
        wav_bytes(session["processed"], session["fs"]),
        media_type="audio/wav",
        headers={
            "Content-Disposition":
                'inline; filename="vozlab_reproduccion.wav"',
            "Cache-Control": "no-store"
        }
    )
