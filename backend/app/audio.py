
import io
import uuid
from dataclasses import dataclass
from typing import Optional

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt


@dataclass
class AudioSession:
    # Grabacion original: nunca se modifica.
    original_audio: np.ndarray
    audio: np.ndarray
    sample_rate: int

    # Configuracion de ruido.
    noise_type: Optional[str] = None
    noise_amount: float = 0.0
    noise_frequency: float = 440.0
    noise_seed: Optional[int] = None

    # Configuracion de filtro.
    filter_type: Optional[str] = None
    low_cut: float = 100.0
    high_cut: float = 3400.0
    filter_order: int = 4


SESSIONS = {}


def decode_wav(data: bytes):
    try:
        audio, sample_rate = sf.read(
            io.BytesIO(data),
            dtype="float32",
            always_2d=True
        )
    except Exception as exc:
        raise ValueError(f"No se pudo leer el WAV: {exc}")

    if audio.size == 0:
        raise ValueError("El archivo esta vacio.")

    if not 4000 <= sample_rate <= 192000:
        raise ValueError("Frecuencia de muestreo no valida.")

    return audio, int(sample_rate)


def encode_wav(audio, sample_rate):
    buffer = io.BytesIO()

    sf.write(
        buffer,
        np.clip(audio, -1, 1),
        sample_rate,
        format="WAV",
        subtype="PCM_16"
    )

    return buffer.getvalue()


def create_session(audio, sample_rate):
    session_id = str(uuid.uuid4())

    original = np.asarray(audio, dtype=np.float32).copy()

    SESSIONS[session_id] = AudioSession(
        original_audio=original,
        audio=original.copy(),
        sample_rate=sample_rate
    )

    return session_id


def analyze(audio, sample_rate, reference=None):
    mono = np.mean(audio, axis=1)
    n = len(mono)

    duration = n / sample_rate

    stride = max(1, n // 5000)

    time = np.arange(0, n, stride) / sample_rate
    waveform = mono[::stride]

    window = np.hanning(n)

    spectrum = np.abs(
        np.fft.rfft(mono * window)
    )

    frequencies = np.fft.rfftfreq(
        n,
        d=1 / sample_rate
    )

    spectrum_db = 20 * np.log10(
        np.maximum(
            spectrum / max(np.max(spectrum), 1e-12),
            1e-8
        )
    )

    peak = float(np.max(np.abs(mono)))
    rms = float(np.sqrt(np.mean(mono ** 2)))

    snr = None
    mse = None

    if reference is not None and reference.shape == audio.shape:
        error = audio - reference

        noise_power = np.mean(error ** 2)
        signal_power = np.mean(reference ** 2)

        mse = float(np.mean(error ** 2))

        if signal_power > 0:
            snr = float(
                10 * np.log10(
                    signal_power / max(noise_power, 1e-15)
                )
            )

    f_stride = max(1, len(frequencies) // 5000)

    return {
        "sample_rate": sample_rate,
        "duration": duration,
        "samples": n,
        "channels": audio.shape[1],
        "time": time.tolist(),
        "waveform": waveform.tolist(),
        "frequencies": frequencies[::f_stride].tolist(),
        "spectrum_db": spectrum_db[::f_stride].tolist(),
        "metrics": {
            "peak": peak,
            "rms": rms,
            "snr_db": snr,
            "mse": mse
        }
    }


def generate_noise(session):
    n = session.original_audio.shape[0]
    channels = session.original_audio.shape[1]

    t = np.arange(n) / session.sample_rate

    if session.noise_type == "white":
        rng = np.random.default_rng(session.noise_seed)

        noise = rng.normal(
            0,
            1,
            size=session.original_audio.shape
        )

    elif session.noise_type == "sine":
        wave = np.sin(
            2 * np.pi * session.noise_frequency * t
        )[:, None]

        noise = np.repeat(wave, channels, axis=1)

    else:
        return np.zeros_like(session.original_audio)

    noise = noise / max(np.max(np.abs(noise)), 1e-12)

    return noise.astype(np.float32)


def filter_audio(audio, sample_rate, filter_type, low_cut, high_cut, order):
    nyquist = sample_rate / 2

    if not 1 <= order <= 10:
        raise ValueError("Orden de filtro no valido.")

    if filter_type == "lowpass":
        if not 1 < high_cut < nyquist:
            raise ValueError("Frecuencia de corte no valida.")

        sos = butter(
            order,
            high_cut / nyquist,
            btype="lowpass",
            output="sos"
        )

    elif filter_type == "highpass":
        if not 1 < low_cut < nyquist:
            raise ValueError("Frecuencia de corte no valida.")

        sos = butter(
            order,
            low_cut / nyquist,
            btype="highpass",
            output="sos"
        )

    elif filter_type == "bandpass":
        if not 1 < low_cut < high_cut < nyquist:
            raise ValueError("Rango de frecuencias no valido.")

        sos = butter(
            order,
            [low_cut / nyquist, high_cut / nyquist],
            btype="bandpass",
            output="sos"
        )

    else:
        raise ValueError("Tipo de filtro desconocido.")

    try:
        return sosfiltfilt(sos, audio, axis=0)

    except ValueError:
        raise ValueError(
            "El audio es demasiado corto para este filtro."
        )


def process_session(session):
    # Siempre comenzar desde la grabacion original.
    result = session.original_audio.copy()

    # Primero se genera el ruido.
    if session.noise_type is not None and session.noise_amount > 0:
        noise = generate_noise(session)

        result = (
            result + noise * session.noise_amount
        )

    # Despues se aplica el filtro seleccionado.
    if session.filter_type is not None:
        result = filter_audio(
            result,
            session.sample_rate,
            session.filter_type,
            session.low_cut,
            session.high_cut,
            session.filter_order
        )

    session.audio = np.clip(
        result, -1, 1
    ).astype(np.float32)

    return session.audio


def add_noise(session, noise_type, amount, frequency=440):
    if noise_type not in ("white", "sine"):
        raise ValueError("Tipo de ruido desconocido.")

    if not 0 <= amount <= 1:
        raise ValueError("Intensidad no valida.")

    if noise_type == "sine":
        if not 20 <= frequency < session.sample_rate / 2:
            raise ValueError("Frecuencia de ruido no valida.")

    # Reemplazar la configuracion anterior.
    session.noise_type = noise_type
    session.noise_amount = amount
    session.noise_frequency = frequency

    # Una semilla nueva genera una nueva realizacion del ruido blanco.
    session.noise_seed = int(
        np.random.SeedSequence().generate_state(1)[0]
    )

    return process_session(session)


def apply_filter(session, filter_type, low_cut, high_cut, order):
    # Validar antes de cambiar la configuracion guardada.
    filter_audio(
        session.original_audio,
        session.sample_rate,
        filter_type,
        low_cut,
        high_cut,
        order
    )

    session.filter_type = filter_type
    session.low_cut = low_cut
    session.high_cut = high_cut
    session.filter_order = order

    return process_session(session)


def reset_session(session):
    session.noise_type = None
    session.noise_amount = 0.0
    session.noise_frequency = 440.0
    session.noise_seed = None

    session.filter_type = None
    session.low_cut = 100.0
    session.high_cut = 3400.0
    session.filter_order = 4

    session.audio = session.original_audio.copy()

    return session.audio
