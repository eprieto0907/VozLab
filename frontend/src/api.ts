
const API_URL = "http://127.0.0.1:8000";

async function request<T>(
  url: string,
  options?: RequestInit
): Promise<T> {

  const response = await fetch(
    `${API_URL}${url}`,
    options
  );

  if (!response.ok) {

    let message = `Error ${response.status}`;

    try {
      const body = await response.json();
      message = body.detail || message;
    } catch {
      // La respuesta no contiene JSON.
    }

    throw new Error(message);
  }

  return response.json() as Promise<T>;
}


export interface Metrics {
  peak: number;
  rms: number;
  snr_db: number | null;
  mse: number | null;
}


export interface Analysis {
  sample_rate: number;
  duration: number;
  samples: number;
  channels: number;

  time: number[];
  waveform: number[];

  frequencies: number[];
  spectrum_db: number[];

  metrics: Metrics;
}


export interface UploadResult {
  audio_id: string;
  analysis: Analysis;
}


export async function uploadAudio(
  file: File
): Promise<UploadResult> {

  const form = new FormData();

  form.append("file", file);

  return request<UploadResult>(
    "/api/audio/upload",
    {
      method: "POST",
      body: form
    }
  );
}


export async function analyzeAudio(
  id: string
): Promise<Analysis> {

  return request<Analysis>(
    `/api/audio/${id}/analysis`
  );
}


export async function addNoise(
  id: string,
  noise_type: string,
  amount: number,
  frequency: number
) {

  return request<{
    message: string;
    analysis: Analysis;
  }>(
    `/api/audio/${id}/noise`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        noise_type,
        amount,
        frequency
      })
    }
  );
}


export async function applyFilter(
  id: string,
  filter_type: string,
  low_cut: number,
  high_cut: number,
  order: number
) {

  return request<{
    message: string;
    analysis: Analysis;
  }>(
    `/api/audio/${id}/filter`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        filter_type,
        low_cut,
        high_cut,
        order
      })
    }
  );
}


export function downloadUrl(id: string) {
  return `${API_URL}/api/audio/${id}/download`;
}


export async function resetAudio(
  id: string
): Promise<{
  message: string;
  analysis: Analysis;
}> {
  return request<{
    message: string;
    analysis: Analysis;
  }>(
    `/api/audio/${id}/reset`,
    {
      method: "POST"
    }
  );
}

