
import { useEffect, useRef, useState } from 'react';

// @ts-ignore react-plotly.js ships no type declarations
import Plot from 'react-plotly.js';

import {
  applyFilter,
  applyNoise,
  downloadUrl,
  streamUrl,
  resetAudio,
  uploadWav
} from './api';

import type {
  Analysis,
  AudioInfo,
  Config,
  Metrics
} from './api';

const initial: Config = {
  noise_type: 'none',
  noise_level: 0.25,
  noise_frequency: 440,
  filter_type: 'none',
  low_cut: 200,
  high_cut: 3400,
  filter_order: 4
};

// Convierte AudioBuffer a WAV PCM de 16 bits.
function wavBlob(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const samples = buffer.length;
  const sampleRate = buffer.sampleRate;

  const data = new Float32Array(samples * channels);

  for (let channel = 0; channel < channels; channel++) {
    const audioChannel = buffer.getChannelData(channel);

    for (let i = 0; i < samples; i++) {
      data[i * channels + channel] = audioChannel[i];
    }
  }

  const arrayBuffer = new ArrayBuffer(44 + data.length * 2);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + data.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, data.length * 2, true);

  let offset = 44;

  for (const sample of data) {
    const normalized = Math.max(-1, Math.min(1, sample));

    const value = normalized < 0
      ? normalized * 32768
      : normalized * 32767;

    view.setInt16(offset, value, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], {
    type: 'audio/wav'
  });
}

// Componente de métricas.
function Metric({
  title,
  value,
  sub
}: {
  title: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="metric">
      <small>{title}</small>
      <strong>{value}</strong>
      <span>{sub}</span>
    </div>
  );
}

export default function App() {
  const [audio, setAudio] = useState<AudioInfo | null>(null);
  const [plot, setPlot] = useState<Analysis | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  const [cfg, setCfg] = useState<Config>({ ...initial });

  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);

  const [error, setError] = useState('');
  const [status, setStatus] = useState(
    'Carga un WAV o graba una muestra.'
  );

  const [playbackVersion, setPlaybackVersion] = useState(0);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);

  // Liberar recursos al desmontar el componente.
  useEffect(() => {
    return () => {
      if (recorder.current) {
        recorder.current.onstop = null;
        recorder.current.ondataavailable = null;

        if (recorder.current.state !== 'inactive') {
          recorder.current.stop();
        }
      }

      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  // Actualizar configuración.
  function updateConfig<K extends keyof Config>(
    key: K,
    value: Config[K]
  ) {
    setCfg(previous => ({
      ...previous,
      [key]: value
    }));
  }

  // Cargar audio WAV.
  async function load(file: File) {
    setBusy(true);
    setError('');

    try {
      const result = await uploadWav(file);

      setAudio(result);
      setPlot(result.analysis);
      setMetrics(result.metrics);

      setCfg({ ...initial });

      setPlaybackVersion(version => version + 1);

      setStatus(`Audio cargado: ${result.filename}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Error al cargar el audio.'
      );
    } finally {
      setBusy(false);
    }
  }

  // Liberar micrófono.
  function mediaStreamCleanup() {
    stream.current?.getTracks().forEach(track => track.stop());

    stream.current = null;
    recorder.current = null;

    setRecording(false);
  }

  // Iniciar grabación.
  async function start() {
    setError('');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'El navegador no permite acceder al micrófono. Utiliza HTTPS o localhost.'
        );
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      stream.current = mediaStream;

      const mediaRecorder = new MediaRecorder(mediaStream);

      recorder.current = mediaRecorder;
      chunks.current = [];

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          chunks.current.push(event.data);
        }
      };

      mediaRecorder.onerror = () => {
        setError('Ocurrió un error durante la grabación.');
      };

      mediaRecorder.onstop = async () => {
        const context = new AudioContext();

        try {
          const blob = new Blob(chunks.current, {
            type: mediaRecorder.mimeType || 'audio/webm'
          });

          const decoded = await context.decodeAudioData(
            await blob.arrayBuffer()
          );

          const wav = wavBlob(decoded);

          const file = new File(
            [wav],
            'grabacion_vozlab.wav',
            { type: 'audio/wav' }
          );

          await load(file);
        } catch (e) {
          setError(
            `No se pudo convertir la grabación: ${
              e instanceof Error ? e.message : 'error desconocido'
            }`
          );
        } finally {
          await context.close();

          mediaStream.getTracks().forEach(track => track.stop());

          if (stream.current === mediaStream) {
            stream.current = null;
          }

          recorder.current = null;
          setRecording(false);
        }
      };

      mediaRecorder.start();

      setRecording(true);
      setStatus('Grabando...');
    } catch (e) {
      mediaStreamCleanup();

      setError(
        e instanceof Error
          ? e.message
          : 'No se pudo acceder al micrófono.'
      );
    }
  }

  // Detener grabación.
  function stop() {
    if (recorder.current?.state === 'recording') {
      recorder.current.stop();

      setRecording(false);
      setStatus('Procesando grabación...');
    }
  }

  // Aplicar ruido y filtros.
  // Cada experimento comienza desde el audio original.
  
async function apply() {
  if (!audio || busy) return;

  setBusy(true);
  setError('');

  try {
    // Comenzar siempre desde el audio original.
    let result = await resetAudio(audio.audio_id);

    // Aplicar ruido.
    if (cfg.noise_type !== 'none') {
      result = await applyNoise(audio.audio_id, cfg);
    }

    // Aplicar filtro sobre la señal resultante.
    if (cfg.filter_type !== 'none') {
      result = await applyFilter(audio.audio_id, cfg);
    }

    // Actualizar resultados.
    setPlot(result.analysis);
    setMetrics(result.metrics);

    setPlaybackVersion(version => version + 1);

    setStatus('Procesamiento aplicado correctamente.');

  } catch (e) {
    setError(
      e instanceof Error
        ? e.message
        : 'Error durante el procesamiento.'
    );
  } finally {
    setBusy(false);
  }
}

  // Restaurar audio original.
  async function reset() {
    if (!audio || busy) return;

    setBusy(true);
    setError('');

    try {
      const result = await resetAudio(audio.audio_id);

      setPlot(result.analysis);
      setMetrics(result.metrics);

      setCfg({ ...initial });

      setPlaybackVersion(version => version + 1);

      setStatus('Se restauró el audio original.');
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Error al restaurar el audio.'
      );
    } finally {
      setBusy(false);
    }
  }

  // Formatear métricas.
  const fmt = (value: number | null, decimals = 4) => {
    return value === null ? 'N/D' : value.toFixed(decimals);
  };

  // Configuración de las gráficas.
  const chartLayout = {
    autosize: true,
    height: 255,
    margin: {
      l: 48,
      r: 12,
      t: 10,
      b: 42
    },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: {
      color: '#9fb0c4'
    },
    xaxis: {
      gridcolor: '#26384c'
    },
    yaxis: {
      gridcolor: '#26384c'
    }
  };

  return (
    <main className="shell">

      {/* ENCABEZADO */}
      <header>
        <div className="logo">V</div>

        <div>
          <b>VozLab</b>
          <small>
            Laboratorio interactivo de señales de voz
          </small>
        </div>

        <span className="pill">DSP · AUDIO</span>
      </header>

      {/* PRESENTACIÓN */}
      <section className="hero">
        <label>PROCESAMIENTO DIGITAL DE SEÑALES</label>

        <h1>
          Explora tu voz.
          <br />
          <em>Entiende el sonido.</em>
        </h1>

        <p>
          Visualiza señales, experimenta con ruido y filtros
          digitales, y compara los resultados desde una misma
          herramienta.
        </p>
      </section>

      <div className="layout">

        {/* PANEL IZQUIERDO */}
        <aside className="panel">

          {/* ENTRADA DE AUDIO */}
          <div className="heading">
            <i>01</i>

            <div>
              <b>Entrada de audio</b>
              <small>
                Sube un WAV o graba con tu micrófono.
              </small>
            </div>
          </div>

          <label className="upload">
            ↑
            <b>Seleccionar archivo WAV</b>
            <small>Formato WAV · mono o estéreo</small>

            <input
              type="file"
              accept=".wav,audio/wav"
              disabled={busy || recording}
              onChange={event => {
                const file = event.target.files?.[0];

                if (file) {
                  void load(file);
                }

                event.target.value = '';
              }}
            />
          </label>

          <div className="or">o</div>

          <button
            className="btn secondary wide"
            disabled={busy || recording}
            onClick={() => void start()}
          >
            ● Grabar voz
          </button>

          {recording && (
            <button
              className="btn danger wide"
              onClick={stop}
            >
              ■ Detener grabación
            </button>
          )}

          {/* INFORMACIÓN DEL AUDIO */}
          {audio && (
            <div className="file">
              <b>WAV</b>

              <div>
                <strong>{audio.filename}</strong>

                <small>
                  {audio.sample_rate.toLocaleString()} Hz
                  {' · '}
                  {audio.duration.toFixed(2)} s
                  {' · '}
                  {audio.samples.toLocaleString()} muestras
                </small>
              </div>
            </div>
          )}

          {/* REPRODUCTOR */}
          {audio && (
            <div className="playback">
              <label>Escucha el audio actual</label>

              <audio
                key={playbackVersion}
                controls
                preload="metadata"
                src={streamUrl(audio.audio_id)}
              >
                Tu navegador no admite la reproducción de audio.
              </audio>

              <small>
                El reproductor se actualiza al aplicar filtros
                o restablecer el original.
              </small>
            </div>
          )}

          {/* PROCESAMIENTO */}
          <div className="heading subhead">
            <i>02</i>

            <div>
              <b>Procesamiento</b>
              <small>Configura ruido y filtrado.</small>
            </div>
          </div>

          {/* TIPO DE RUIDO */}
          <div className="field">
            <label>Tipo de ruido</label>

            <select
              value={cfg.noise_type}
              disabled={busy}
              onChange={event =>
                updateConfig(
                  'noise_type',
                  event.target.value as Config['noise_type']
                )
              }
            >
              <option value="none">Sin ruido</option>
              <option value="white">Ruido blanco</option>
              <option value="sinusoidal">Ruido sinusoidal</option>
            </select>
          </div>

          {/* INTENSIDAD */}
          {cfg.noise_type !== 'none' && (
            <>
              <div className="field">
                <label>
                  Intensidad
                  <b>{cfg.noise_level.toFixed(2)}</b>
                </label>

                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={cfg.noise_level}
                  disabled={busy}
                  onChange={event =>
                    updateConfig(
                      'noise_level',
                      Number(event.target.value)
                    )
                  }
                />
              </div>

              {cfg.noise_type === 'sinusoidal' && (
                <div className="field">
                  <label>Frecuencia del tono (Hz)</label>

                  <input
                    type="number"
                    min="1"
                    value={cfg.noise_frequency}
                    disabled={busy}
                    onChange={event =>
                      updateConfig(
                        'noise_frequency',
                        Number(event.target.value)
                      )
                    }
                  />
                </div>
              )}
            </>
          )}

          {/* FILTRO */}
          <div className="field">
            <label>Filtro digital</label>

            <select
              value={cfg.filter_type}
              disabled={busy}
              onChange={event =>
                updateConfig(
                  'filter_type',
                  event.target.value as Config['filter_type']
                )
              }
            >
              <option value="none">Sin filtro</option>
              <option value="lowpass">Pasa-bajas</option>
              <option value="highpass">Pasa-altas</option>
              <option value="bandpass">Pasa-banda</option>
            </select>
          </div>

          {/* FRECUENCIA INFERIOR */}
          {(cfg.filter_type === 'highpass' ||
            cfg.filter_type === 'bandpass') && (
            <div className="field">
              <label>
                Frecuencia inferior / corte (Hz)
              </label>

              <input
                type="number"
                min="1"
                value={cfg.low_cut}
                disabled={busy}
                onChange={event =>
                  updateConfig(
                    'low_cut',
                    Number(event.target.value)
                  )
                }
              />
            </div>
          )}

          {/* FRECUENCIA SUPERIOR */}
          {(cfg.filter_type === 'lowpass' ||
            cfg.filter_type === 'bandpass') && (
            <div className="field">
              <label>
                Frecuencia superior / corte (Hz)
              </label>

              <input
                type="number"
                min="1"
                value={cfg.high_cut}
                disabled={busy}
                onChange={event =>
                  updateConfig(
                    'high_cut',
                    Number(event.target.value)
                  )
                }
              />
            </div>
          )}

          {/* ORDEN DEL FILTRO */}
          {cfg.filter_type !== 'none' && (
            <div className="field">
              <label>Orden del filtro</label>

              <select
                value={cfg.filter_order}
                disabled={busy}
                onChange={event =>
                  updateConfig(
                    'filter_order',
                    Number(event.target.value)
                  )
                }
              >
                {[2, 3, 4, 5, 6, 8, 10].map(number => (
                  <option key={number} value={number}>
                    {number}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* BOTONES */}
          <button
            className="btn primary wide"
            disabled={!audio || busy || recording}
            onClick={() => void apply()}
          >
            {busy ? 'Procesando...' : 'Aplicar procesamiento'}
          </button>

          <button
            className="btn ghost wide"
            disabled={!audio || busy || recording}
            onClick={() => void reset()}
          >
            ↺ Restablecer original
          </button>

          {audio && (
            <a
              className="btn download wide"
              href={downloadUrl(audio.audio_id)}
            >
              ↓ Descargar audio procesado
            </a>
          )}

          <p className="hint">
            Cada experimento comienza desde el audio original.
            El ruido y los filtros no se acumulan entre ejecuciones.
          </p>

        </aside>

        {/* PANEL DERECHO */}
        <section className="right">

          {/* ANÁLISIS DE LA SEÑAL */}
          <div className="panel chartpanel">

            <div className="heading">
              <i>03</i>

              <div>
                <b>Análisis de la señal</b>
                <small>
                  Representación temporal y frecuencial.
                </small>
              </div>
            </div>

            {plot ? (
              <div className="charts">

                {/* DOMINIO DEL TIEMPO */}
                <div className="chart">
                  <b>Dominio del tiempo</b>
                  <small>Amplitud vs. tiempo</small>

                  <Plot
                    data={[
                      {
                        x: plot.time,
                        y: plot.waveform,
                        type: 'scatter',
                        mode: 'lines',
                        line: {
                          color: '#43c4ce',
                          width: 1
                        }
                      }
                    ]}
                    layout={{
                      ...chartLayout,
                      xaxis: {
                        ...chartLayout.xaxis,
                        title: 'Tiempo (s)'
                      },
                      yaxis: {
                        ...chartLayout.yaxis,
                        title: 'Amplitud'
                      }
                    }}
                    config={{
                      responsive: true,
                      displaylogo: false
                    }}
                    style={{ width: '100%' }}
                  />
                </div>

                {/* DOMINIO DE LA FRECUENCIA */}
                <div className="chart">
                  <b>Dominio de la frecuencia</b>
                  <small>Magnitud espectral (dB)</small>

                  <Plot
                    data={[
                      {
                        x: plot.frequencies,
                        y: plot.spectrum_db,
                        type: 'scatter',
                        mode: 'lines',
                        line: {
                          color: '#9987f5',
                          width: 1.2
                        }
                      }
                    ]}
                    layout={{
                      ...chartLayout,
                      xaxis: {
                        ...chartLayout.xaxis,
                        title: 'Frecuencia (Hz)'
                      },
                      yaxis: {
                        ...chartLayout.yaxis,
                        title: 'Magnitud (dB)'
                      }
                    }}
                    config={{
                      responsive: true,
                      displaylogo: false
                    }}
                    style={{ width: '100%' }}
                  />
                </div>

              </div>
            ) : (
              <div className="empty">
                <span>∿</span>
                <b>Tu señal aparecerá aquí</b>
                <small>
                  Carga un WAV o realiza una grabación
                  para comenzar.
                </small>
              </div>
            )}

          </div>

          {/* MÉTRICAS */}
          <div className="panel metricpanel">

            <div className="heading">
              <i>04</i>

              <div>
                <b>Métricas de evaluación</b>
                <small>
                  Comparación con la señal original.
                </small>
              </div>
            </div>

            <div className="metrics">

              <Metric
                title="SNR"
                value={
                  metrics?.snr_db == null
                    ? 'N/D'
                    : `${fmt(metrics.snr_db, 2)} dB`
                }
                sub="Relación señal-ruido"
              />

              <Metric
                title="MSE"
                value={
                  metrics
                    ? fmt(metrics.mse, 6)
                    : '—'
                }
                sub="Error cuadrático medio"
              />

              <Metric
                title="RMS"
                value={
                  metrics
                    ? fmt(metrics.rms)
                    : '—'
                }
                sub="Valor eficaz"
              />

              <Metric
                title="Pico"
                value={
                  metrics
                    ? fmt(metrics.peak)
                    : '—'
                }
                sub="Amplitud máxima"
              />

            </div>

            <p className="hint">
              SNR y MSE se calculan respecto al audio original
              cargado. Si el archivo ya contiene ruido, no
              representan una comparación contra una voz ideal
              sin ruido.
            </p>

          </div>

          {/* ESTADO */}
          <div className="status">
            ●{' '}
            {error ? (
              <span className="error">{error}</span>
            ) : (
              status
            )}
          </div>

        </section>
      </div>

      {/* PIE DE PÁGINA */}
      <footer>
        <b>VozLab</b>
        {' · '}
        Proyecto académico · Universidad Nacional de Colombia

        <span>
          Análisis · Ruido · Filtrado
        </span>
      </footer>

    </main>
  );
}
