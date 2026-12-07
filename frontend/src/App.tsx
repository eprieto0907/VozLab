
import { useEffect, useRef, useState } from "react";
import Plot from "react-plotly.js";

import {
  addNoise,
  applyFilter,
  downloadUrl,
  uploadAudio,
  resetAudio,
  type Analysis
} from "./api";


function encodeWav(
  samples: Float32Array,
  sampleRate: number
): Blob {

  const buffer = new ArrayBuffer(
    44 + samples.length * 2
  );

  const view = new DataView(buffer);

  const write = (
    offset: number,
    value: string
  ) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(
        offset + i,
        value.charCodeAt(i)
      );
    }
  };

  write(0, "RIFF");

  view.setUint32(
    4,
    36 + samples.length * 2,
    true
  );

  write(8, "WAVE");
  write(12, "fmt ");

  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);

  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);

  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  write(36, "data");

  view.setUint32(
    40,
    samples.length * 2,
    true
  );

  let offset = 44;

  for (let i = 0; i < samples.length; i++) {

    const sample = Math.max(
      -1,
      Math.min(1, samples[i])
    );

    view.setInt16(
      offset,
      sample < 0
        ? sample * 0x8000
        : sample * 0x7fff,
      true
    );

    offset += 2;
  }

  return new Blob(
    [buffer],
    { type: "audio/wav" }
  );
}


function Metric({
  label,
  value
}: {
  label: string;
  value: string;
}) {

  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}


export default function App() {

  const [audioId, setAudioId] = useState("");
  const [analysis, setAnalysis] =
    useState<Analysis | null>(null);

  const [fileName, setFileName] = useState("");

  const [status, setStatus] =
    useState(false);

  const [message, setMessage] = useState(
    "Carga un WAV o graba tu voz para comenzar."
  );

  const [error, setError] = useState("");

  const [recording, setRecording] =
    useState(false);

  const [noiseType, setNoiseType] =
    useState("white");

  const [noiseAmount, setNoiseAmount] =
    useState(0.12);

  const [noiseFrequency, setNoiseFrequency] =
    useState(440);

  const [filterType, setFilterType] =
    useState("bandpass");

  const [lowCut, setLowCut] = useState(100);
  const [highCut, setHighCut] = useState(3400);
  const [filterOrder, setFilterOrder] = useState(4);

  const [audioUrl, setAudioUrl] = useState("");

  const audioContextRef =
    useRef<AudioContext | null>(null);

  const streamRef =
    useRef<MediaStream | null>(null);

  const processorRef =
    useRef<ScriptProcessorNode | null>(null);

  const sourceRef =
    useRef<MediaStreamAudioSourceNode | null>(null);

  const chunksRef =
    useRef<Float32Array[]>([]);

  const sampleRateRef = useRef(44100);


  useEffect(() => {
    return () => {
      streamRef.current
        ?.getTracks()
        .forEach(track => track.stop());

      void audioContextRef.current?.close();
    };
  }, []);


  async function handleUpload(file?: File) {

    if (!file) return;

    setError("");
    setStatus(true);

    setMessage("Cargando y analizando audio...");

    try {

      const result = await uploadAudio(file);

      setAudioId(result.audio_id);
      setAnalysis(result.analysis);

      setFileName(file.name);

      setMessage("Audio cargado correctamente.");

      setAudioUrl("");

    } catch (e) {

      setError(
        e instanceof Error
          ? e.message
          : "No se pudo cargar el audio."
      );

    } finally {

      setStatus(false);
    }
  }


  async function startRecording() {

    setError("");

    try {

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: true
        });

      streamRef.current = stream;

      const context = new AudioContext();

      audioContextRef.current = context;

      sampleRateRef.current = context.sampleRate;

      const source =
        context.createMediaStreamSource(stream);

      const processor =
        context.createScriptProcessor(
          4096,
          1,
          1
        );

      chunksRef.current = [];

      processor.onaudioprocess = event => {

        chunksRef.current.push(
          new Float32Array(
            event.inputBuffer.getChannelData(0)
          )
        );
      };

      source.connect(processor);
      processor.connect(context.destination);

      sourceRef.current = source;
      processorRef.current = processor;

      setRecording(true);

      setMessage(
        "Grabando... habla cerca del microfono."
      );

    } catch {

      setError(
        "No se pudo acceder al microfono. Revisa los permisos del navegador."
      );
    }
  }


  async function stopRecording() {

    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();

    streamRef.current
      ?.getTracks()
      .forEach(track => track.stop());

    await audioContextRef.current?.close();

    processorRef.current = null;
    sourceRef.current = null;
    streamRef.current = null;
    audioContextRef.current = null;

    setRecording(false);

    const total = chunksRef.current.reduce(
      (sum, chunk) => sum + chunk.length,
      0
    );

    if (!total) {

      setError("No se capturo audio.");

      return;
    }

    const samples = new Float32Array(total);

    let offset = 0;

    for (const chunk of chunksRef.current) {

      samples.set(chunk, offset);

      offset += chunk.length;
    }

    const wav = encodeWav(
      samples,
      sampleRateRef.current
    );

    const file = new File(
      [wav],
      `grabacion_vozlab_${Date.now()}.wav`,
      { type: "audio/wav" }
    );

    await handleUpload(file);
  }


  async function runNoise() {

    if (!audioId) return;

    setError("");
    setStatus(true);
    setMessage("Agregando ruido...");

    try {

      const result = await addNoise(
        audioId,
        noiseType,
        noiseAmount,
        noiseFrequency
      );

      setAnalysis(result.analysis);
      setMessage(result.message);

      setAudioUrl("");

    } catch (e) {

      setError(
        e instanceof Error
          ? e.message
          : "Error al agregar ruido."
      );

    } finally {

      setStatus(false);
    }
  }


  async function runFilter() {

    if (!audioId) return;

    setError("");
    setStatus(true);

    setMessage("Aplicando filtro digital...");

    try {

      const result = await applyFilter(
        audioId,
        filterType,
        lowCut,
        highCut,
        filterOrder
      );

      setAnalysis(result.analysis);
      setMessage(result.message);

      setAudioUrl("");

    } catch (e) {

      setError(
        e instanceof Error
          ? e.message
          : "Error al aplicar el filtro."
      );

    } finally {

      setStatus(false);
    }
  }


async function handleReset() {
  if (!audioId) return;

  setError("");
  setStatus(true);
  setMessage("Restableciendo audio original...");

  try {
    const result = await resetAudio(audioId);

    setAnalysis(result.analysis);
    setAudioUrl("");

    setMessage(result.message);

  } catch (e) {
    setError(
      e instanceof Error
        ? e.message
        : "No se pudo restablecer el audio."
    );

  } finally {
    setStatus(false);
  }
}


  const ready = Boolean(audioId && analysis);

  const plotLayout = {
    autosize: true,

    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",

    font: {
      color: "#b9c4d8"
    },

    margin: {
      l: 48,
      r: 18,
      t: 16,
      b: 42
    },

    xaxis: {
      gridcolor: "#263149"
    },

    yaxis: {
      gridcolor: "#263149"
    }
  };


  return (

    <main className="shell">

      <header className="topbar">

        <a className="brand" href="#">
          <span className="brand-icon">♫</span>
          <span>Voz<span className="accent">Lab</span></span>
        </a>

        <span className="top-tag">
          LABORATORIO DIGITAL DE AUDIO
        </span>

      </header>


      <section className="hero">

        <div>

          <div className="eyebrow">
            <span className="pulse" />
            PROCESAMIENTO DIGITAL DE SEÑALES
          </div>

          <h1>
            Tu voz, <span>más clara.</span>
          </h1>

          <p className="hero-copy">
            Explora, analiza y mejora señales de voz
            mediante herramientas de procesamiento
            digital de audio.
          </p>

        </div>

        <div className="hero-orb">
          <div className="orb-inner">♫</div>
        </div>

      </section>


      <section className="workspace">

        <div className="section-heading">

          <div>
            <span className="step">01</span>
            <h2>Adquisición de audio</h2>
          </div>

          <span className="muted">
            Carga o graba una señal
          </span>

        </div>


        <div className="acquisition-grid">

          <label className="upload-card">

            <input
              type="file"
              accept=".wav,audio/wav"
              onChange={e =>
                void handleUpload(e.target.files?.[0])
              }
            />

            <span className="card-icon">↑</span>

            <strong>Subir archivo WAV</strong>

            <span className="muted">
              Selecciona una grabacion desde tu equipo
            </span>

            <span className="outline-button">
              Seleccionar archivo
            </span>

          </label>


          <div className="record-card">

            <span className="card-icon">◉</span>

            <strong>Grabar voz</strong>

            <span className="muted">
              Usa el microfono de tu dispositivo
            </span>

            <button
              className={
                recording
                  ? "record-button recording"
                  : "record-button"
              }
              onClick={() =>
                recording
                  ? void stopRecording()
                  : void startRecording()
              }
              disabled={status}
            >

              <span className="record-dot" />

              {recording
                ? "Detener grabacion"
                : "Iniciar grabacion"}

            </button>

          </div>

        </div>


        <div className="status-line">
          <span className="status-dot" />
          {message}
          {fileName && (
            <span className="file-name">
              · {fileName}
            </span>
          )}
        </div>

        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

      </section>


      <section className="workspace">

        <div className="section-heading">

          <div>
            <span className="step">02</span>
            <h2>Análisis de la señal</h2>
          </div>

          <span className="muted">
            Dominio temporal y frecuencial
          </span>

        </div>


        {!ready ? (

          <div className="empty-state">

            <span className="empty-wave">〰</span>

            <strong>
              Aún no hay una señal cargada
            </strong>

            <span className="muted">
              Sube o graba un audio para visualizarlo.
            </span>

          </div>

        ) : (

          <>

            <div className="metrics-grid">

              <Metric
                label="Duración"
                value={`${analysis!.duration.toFixed(2)} s`}
              />

              <Metric
                label="Frecuencia de muestreo"
                value={`${(analysis!.sample_rate / 1000).toFixed(1)} kHz`}
              />

              <Metric
                label="Canales"
                value={String(analysis!.channels)}
              />

              <Metric
                label="Muestras"
                value={analysis!.samples.toLocaleString("es-CO")}
              />

            </div>


            <div className="chart-grid">

              <div className="chart-card">

                <div className="chart-title">
                  <strong>Forma de onda</strong>
                  <span>Amplitud vs. tiempo</span>
                </div>

                <Plot
                  data={[
                    {
                      x: analysis!.time,
                      y: analysis!.waveform,
                      type: "scatter",
                      mode: "lines",
                      line: {
                        color: "#8b7cff",
                        width: 1.4
                      }
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: {
                      ...plotLayout.xaxis,
                      title: { text: "Tiempo (s)" }
                    },
                    yaxis: {
                      ...plotLayout.yaxis,
                      title: { text: "Amplitud" }
                    }
                  }}
                  config={{
                    responsive: true,
                    displaylogo: false
                  }}
                  style={{
                    width: "100%",
                    height: "280px"
                  }}
                />

              </div>


              <div className="chart-card">

                <div className="chart-title">
                  <strong>Espectro de frecuencias</strong>
                  <span>Magnitud relativa (dB)</span>
                </div>

                <Plot
                  data={[
                    {
                      x: analysis!.frequencies,
                      y: analysis!.spectrum_db,
                      type: "scatter",
                      mode: "lines",
                      line: {
                        color: "#35c6b0",
                        width: 1.5
                      }
                    }
                  ]}
                  layout={{
                    ...plotLayout,
                    xaxis: {
                      ...plotLayout.xaxis,
                      title: { text: "Frecuencia (Hz)" }
                    },
                    yaxis: {
                      ...plotLayout.yaxis,
                      title: { text: "Magnitud (dB)" },
                      range: [-100, 5]
                    }
                  }}
                  config={{
                    responsive: true,
                    displaylogo: false
                  }}
                  style={{
                    width: "100%",
                    height: "280px"
                  }}
                />

              </div>

            </div>


            <div className="metrics-grid secondary-metrics">

              <Metric
                label="Valor pico"
                value={analysis!.metrics.peak.toFixed(4)}
              />

              <Metric
                label="Valor RMS"
                value={analysis!.metrics.rms.toFixed(4)}
              />

              <Metric
                label="SNR"
                value={
                  analysis!.metrics.snr_db === null
                    ? "N/D"
                    : `${analysis!.metrics.snr_db.toFixed(2)} dB`
                }
              />

              <Metric
                label="MSE"
                value={
                  analysis!.metrics.mse === null
                    ? "N/D"
                    : analysis!.metrics.mse.toExponential(3)
                }
              />

            </div>

          </>

        )}

      </section>


      <section className="workspace">

        <div className="section-heading">

          <div>
            <span className="step">03</span>
            <h2>Laboratorio de procesamiento</h2>
          </div>

          <span className="muted">
            Experimenta con la señal
          </span>

        </div>


        <div className="processing-grid">


          <div className="tool-card">

            <div className="tool-heading">

              <span className="tool-icon">∿</span>

              <div>
                <strong>Generador de ruido</strong>
                <span>Simula interferencias</span>
              </div>

            </div>


            <label>
              Tipo de ruido

              <select
                value={noiseType}
                onChange={e =>
                  setNoiseType(e.target.value)
                }
              >
                <option value="white">Ruido blanco</option>
                <option value="sine">Ruido sinusoidal</option>
              </select>
            </label>


            <label>
              Intensidad
              <b>{noiseAmount.toFixed(2)}</b>

              <input
                type="range"
                min="0.01"
                max="0.8"
                step="0.01"
                value={noiseAmount}
                onChange={e =>
                  setNoiseAmount(Number(e.target.value))
                }
              />
            </label>


            {noiseType === "sine" && (

              <label>
                Frecuencia del ruido (Hz)

                <input
                  type="number"
                  min="20"
                  max="10000"
                  value={noiseFrequency}
                  onChange={e =>
                    setNoiseFrequency(Number(e.target.value))
                  }
                />
              </label>

            )}


            <button
              className="primary-button"
              disabled={!ready || status}
              onClick={() => void runNoise()}
            >
              {status ? "Procesando..." : "Agregar ruido"}
            </button>

          </div>



          <div className="tool-card">

            <div className="tool-heading">

              <span className="tool-icon teal">⌁</span>

              <div>
                <strong>Filtros digitales</strong>
                <span>Selecciona una respuesta en frecuencia</span>
              </div>

            </div>


            <label>
              Tipo de filtro

              <select
                value={filterType}
                onChange={e =>
                  setFilterType(e.target.value)
                }
              >
                <option value="lowpass">Pasa-bajas</option>
                <option value="highpass">Pasa-altas</option>
                <option value="bandpass">Pasa-banda</option>
              </select>
            </label>


            {filterType !== "lowpass" && (

              <label>
                Frecuencia inferior (Hz)

                <input
                  type="number"
                  min="1"
                  value={lowCut}
                  onChange={e =>
                    setLowCut(Number(e.target.value))
                  }
                />
              </label>

            )}


            {filterType !== "highpass" && (

              <label>
                Frecuencia superior (Hz)

                <input
                  type="number"
                  min="2"
                  value={highCut}
                  onChange={e =>
                    setHighCut(Number(e.target.value))
                  }
                />
              </label>

            )}


            <label>
              Orden del filtro
              <b>{filterOrder}</b>

              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={filterOrder}
                onChange={e =>
                  setFilterOrder(Number(e.target.value))
                }
              />
            </label>


            <button
              className="primary-button teal-button"
              disabled={!ready || status}
              onClick={() => void runFilter()}
            >
              {status ? "Procesando..." : "Aplicar filtro"}
            </button>

          </div>

        </div>


        <div className="action-bar">

          <div>
            <strong>
              ¿Terminaste de procesar?
            </strong>

            <span className="muted">
              Escucha o exporta el resultado actual.
            </span>
          </div>


          <div className="action-buttons">
            <button
              className="secondary-button"
              disabled={!ready || status}
              onClick={() => void handleReset()}
            >
              ↺ Restablecer original
            </button>

            <button
              className="secondary-button"
              disabled={!ready || status}
              onClick={() =>
                setAudioUrl(downloadUrl(audioId))
              }
            >
              Preparar reproducción
            </button>


            <a
              className={`download-button ${!ready ? "disabled" : ""}`}
              href={ready ? downloadUrl(audioId) : undefined}
              onClick={e => {
                if (!ready) e.preventDefault();
              }}
            >
              ↓ Descargar WAV
            </a>

          </div>

        </div>


        {audioUrl && (
          <audio
            className="audio-player"
            controls
            src={audioUrl}
          />
        )}

      </section>


      <footer>

        <span className="brand">
          <span className="brand-icon">♫</span>
          Voz<span className="accent">Lab</span>
        </span>

        <span>
          Proyecto académico · Procesamiento digital de señales
        </span>

      </footer>

    </main>
  );
}
