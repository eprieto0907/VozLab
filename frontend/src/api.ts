
const BASE = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export type Analysis = {
  time: number[];
  waveform: number[];
  frequencies: number[];
  spectrum_db: number[];
};

export type Metrics = {
  snr_db: number | null;
  mse: number;
  rms: number;
  peak: number;
};

export type AudioInfo = {
  audio_id: string;
  filename: string;
  sample_rate: number;
  duration: number;
  samples: number;
  analysis: Analysis;
  metrics: Metrics;
};

export type Config = {
  noise_type: 'none' | 'white' | 'sinusoidal';
  noise_level: number;
  noise_frequency: number;
  filter_type: 'none' | 'lowpass' | 'highpass' | 'bandpass';
  low_cut: number;
  high_cut: number;
  filter_order: number;
};

// Comprobar respuestas HTTP.
async function checked(response: Response): Promise<Response> {
  if (!response.ok) {
    let message = `Error HTTP ${response.status}`;

    try {
      const data = await response.json();
      message = data.detail || message;
    } catch {
      // Mantener el mensaje HTTP original.
    }

    throw new Error(message);
  }

  return response;
}

// Cargar archivo WAV.
export async function uploadWav(file: File): Promise<AudioInfo> {
  const form = new FormData();
  form.append('file', file);

  const response = await checked(
    await fetch(`${BASE}/api/audio`, {
      method: 'POST',
      body: form
    })
  );

  return response.json() as Promise<AudioInfo>;
}

// Aplicar ruido.
export async function applyNoise(
  id: string,
  config: Config
): Promise<AudioInfo> {
  const response = await checked(
    await fetch(`${BASE}/api/audio/${id}/noise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(config)
    })
  );

  return response.json() as Promise<AudioInfo>;
}

// Aplicar filtro sobre la señal actual.
export async function applyFilter(
  id: string,
  config: Config
): Promise<AudioInfo> {
  const response = await checked(
    await fetch(`${BASE}/api/audio/${id}/filter`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(config)
    })
  );

  return response.json() as Promise<AudioInfo>;
}

// Restaurar audio original.
export async function resetAudio(
  id: string
): Promise<AudioInfo> {
  const response = await checked(
    await fetch(`${BASE}/api/audio/${id}/reset`, {
      method: 'POST'
    })
  );

  return response.json() as Promise<AudioInfo>;
}

// Descargar audio procesado.
export const downloadUrl = (id: string): string =>
  `${BASE}/api/audio/${id}/download`;

// Reproducir audio procesado.
export const streamUrl = (id: string): string =>
  `${BASE}/api/audio/${id}/stream`;
