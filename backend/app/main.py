import io, uuid
import numpy as np
import soundfile as sf
from scipy import signal
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

app = FastAPI(title="VozLab API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173","http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
SESSIONS = {}

class ProcessConfig(BaseModel):
    noise_type: str = "none"
    noise_level: float = Field(0.25, ge=0, le=1)
    noise_frequency: float = Field(440, gt=0, le=20000)
    filter_type: str = "none"
    low_cut: float = Field(200, gt=0, le=96000)
    high_cut: float = Field(3400, gt=0, le=96000)
    filter_order: int = Field(4, ge=1, le=10)

def mono(x):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 2: x = x.mean(axis=1)
    if x.ndim != 1 or not len(x): raise ValueError("Audio vacío o formato no válido.")
    return x

def metrics(x, y):
    n = min(len(x), len(y)); x=x[:n]; y=y[:n]
    mse=float(np.mean((x-y)**2)); p=float(np.mean(x*x))
    snr=None if mse <= 1e-15 or p <= 1e-15 else float(10*np.log10(p/mse))
    return {"snr_db":snr,"mse":mse,"rms":float(np.sqrt(np.mean(y*y))),"peak":float(np.max(np.abs(y)))}

def analysis(x, fs):
    n=len(x); step=max(1,n//5000)
    t=(np.arange(0,n,step)/fs).tolist(); wave=x[::step].astype(float).tolist()
    spec=np.fft.rfft(x*np.hanning(n)); freq=np.fft.rfftfreq(n,1/fs)
    db=20*np.log10(np.maximum(np.abs(spec),1e-12))
    idx=np.flatnonzero(freq<=min(10000,fs/2)); idx=idx[::max(1,len(idx)//4000)]
    return {"time":t,"waveform":wave,"frequencies":freq[idx].tolist(),"spectrum_db":db[idx].tolist()}

def process(original, fs, c):
    y=original.copy()
    if c.noise_type=="white" and c.noise_level:
        y += np.random.default_rng(2026).normal(0,c.noise_level*max(np.std(y),1e-8),len(y))
    elif c.noise_type=="sinusoidal" and c.noise_level:
        t=np.arange(len(y))/fs
        y += c.noise_level*max(np.max(np.abs(y)),1e-8)*np.sin(2*np.pi*c.noise_frequency*t)
    elif c.noise_type not in ("none","white","sinusoidal"): raise ValueError("Tipo de ruido no válido.")
    nyq=fs/2
    if c.filter_type!="none":
        if c.filter_type=="lowpass":
            if not 0<c.high_cut<nyq: raise ValueError(f"Frecuencia superior debe ser menor que {nyq:g} Hz.")
            sos=signal.butter(c.filter_order,c.high_cut,btype="lowpass",fs=fs,output="sos")
        elif c.filter_type=="highpass":
            if not 0<c.low_cut<nyq: raise ValueError(f"Frecuencia inferior debe ser menor que {nyq:g} Hz.")
            sos=signal.butter(c.filter_order,c.low_cut,btype="highpass",fs=fs,output="sos")
        elif c.filter_type=="bandpass":
            if not 0<c.low_cut<c.high_cut<nyq: raise ValueError(f"Debe cumplirse 0 < inferior < superior < {nyq:g} Hz.")
            sos=signal.butter(c.filter_order,[c.low_cut,c.high_cut],btype="bandpass",fs=fs,output="sos")
        else: raise ValueError("Tipo de filtro no válido.")
        try: y=signal.sosfiltfilt(sos,y)
        except ValueError: y=signal.sosfilt(sos,y)
    return np.nan_to_num(y)

def wav_bytes(x,fs):
    b=io.BytesIO(); sf.write(b,np.clip(x,-1,1),fs,format="WAV",subtype="PCM_16"); return b.getvalue()

@app.get("/health")
def health(): return {"status":"ok","service":"VozLab API"}

@app.post("/api/audio")
async def upload(file: UploadFile=File(...)):
    if not file.filename or not file.filename.lower().endswith(".wav"):
        raise HTTPException(400,"Carga un archivo WAV.")
    try:
        x,fs=sf.read(io.BytesIO(await file.read()),dtype="float64",always_2d=False); x=mono(x)
    except Exception as e: raise HTTPException(400,f"No se pudo leer el WAV: {e}")
    if not 4000<=fs<=192000: raise HTTPException(400,"Frecuencia de muestreo fuera del rango 4000–192000 Hz.")
    if len(x)<16: raise HTTPException(400,"Audio demasiado corto.")
    aid=str(uuid.uuid4()); original=x.copy()
    SESSIONS[aid]={"original":original,"processed":original.copy(),"fs":int(fs)}
    return {"audio_id":aid,"filename":file.filename,"sample_rate":int(fs),"duration":len(x)/fs,
            "samples":len(x),"analysis":analysis(x,fs),"metrics":metrics(x,x)}

@app.post("/api/audio/{aid}/process")
def apply(aid:str,c:ProcessConfig):
    s=SESSIONS.get(aid)
    if not s: raise HTTPException(404,"Sesión no encontrada. Vuelve a cargar el WAV.")
    try: y=process(s["original"],s["fs"],c)
    except ValueError as e: raise HTTPException(400,str(e))
    s["processed"]=y
    return {"analysis":analysis(y,s["fs"]),"metrics":metrics(s["original"],y),
            "sample_rate":s["fs"],"duration":len(y)/s["fs"]}

@app.post("/api/audio/{aid}/reset")
def reset(aid:str):
    s=SESSIONS.get(aid)
    if not s: raise HTTPException(404,"Sesión no encontrada.")
    s["processed"]=s["original"].copy(); x=s["original"]
    return {"analysis":analysis(x,s["fs"]),"metrics":metrics(x,x),"sample_rate":s["fs"],"duration":len(x)/s["fs"]}

@app.get("/api/audio/{aid}/download")
def download(aid:str):
    s=SESSIONS.get(aid)
    if not s: raise HTTPException(404,"Sesión no encontrada.")
    return Response(wav_bytes(s["processed"],s["fs"]),media_type="audio/wav",
                    headers={"Content-Disposition":'attachment; filename="vozlab_procesado.wav"'})


@app.get("/api/audio/{aid}/stream")
def stream_audio(aid: str):
    s = SESSIONS.get(aid)
    if not s:
        raise HTTPException(404, "Sesión no encontrada. Vuelve a cargar el WAV.")
    return Response(
        wav_bytes(s["processed"], s["fs"]),
        media_type="audio/wav",
        headers={"Content-Disposition": 'inline; filename="vozlab_reproduccion.wav"',
                 "Cache-Control": "no-store"}
    )
