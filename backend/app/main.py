
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .audio import (
    SESSIONS,
    add_noise,
    analyze,
    apply_filter,
    create_session,
    decode_wav,
    encode_wav,
    reset_session
)


app = FastAPI(
    title="VozLab API",
    version="1.1.0"
)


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


class NoiseRequest(BaseModel):
    noise_type: str = Field(pattern="^(white|sine)$")
    amount: float = Field(ge=0, le=1)
    frequency: float = Field(default=440, gt=0)


class FilterRequest(BaseModel):
    filter_type: str = Field(
        pattern="^(lowpass|highpass|bandpass)$"
    )
    low_cut: float = Field(default=100, gt=0)
    high_cut: float = Field(default=3000, gt=0)
    order: int = Field(default=4, ge=1, le=10)


def get_session(audio_id):
    session = SESSIONS.get(audio_id)

    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Sesion de audio no encontrada."
        )

    return session


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "VozLab API"
    }


@app.post("/api/audio/upload")
async def upload_audio(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".wav"):
        raise HTTPException(
            status_code=415,
            detail="Solo se aceptan archivos WAV."
        )

    data = await file.read()

    if len(data) > 30 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="El archivo supera los 30 MB."
        )

    try:
        audio, sr = decode_wav(data)

        audio_id = create_session(audio, sr)

        return {
            "audio_id": audio_id,
            "analysis": analyze(audio, sr)
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )


@app.get("/api/audio/{audio_id}/analysis")
def get_analysis(audio_id):
    session = get_session(audio_id)

    return analyze(
        session.audio,
        session.sample_rate,
        session.original_audio
    )


@app.post("/api/audio/{audio_id}/noise")
def noise(audio_id, request: NoiseRequest):
    session = get_session(audio_id)

    try:
        result = add_noise(
            session,
            request.noise_type,
            request.amount,
            request.frequency
        )

        return {
            "message": "Ruido actualizado correctamente.",
            "analysis": analyze(
                result,
                session.sample_rate,
                session.original_audio
            )
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )


@app.post("/api/audio/{audio_id}/filter")
def filter_audio_endpoint(audio_id, request: FilterRequest):
    session = get_session(audio_id)

    try:
        result = apply_filter(
            session,
            request.filter_type,
            request.low_cut,
            request.high_cut,
            request.order
        )

        return {
            "message": "Filtro actualizado correctamente.",
            "analysis": analyze(
                result,
                session.sample_rate,
                session.original_audio
            )
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )


@app.post("/api/audio/{audio_id}/reset")
def reset_audio(audio_id):
    session = get_session(audio_id)

    result = reset_session(session)

    return {
        "message": "Audio original restablecido correctamente.",
        "analysis": analyze(
            result,
            session.sample_rate
        )
    }


@app.get("/api/audio/{audio_id}/download")
def download_audio(audio_id):
    session = get_session(audio_id)

    wav = encode_wav(
        session.audio,
        session.sample_rate
    )

    return Response(
        content=wav,
        media_type="audio/wav",
        headers={
            "Content-Disposition":
            'attachment; filename="vozlab_procesado.wav"'
        }
    )
