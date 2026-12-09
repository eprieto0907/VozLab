const BASE=import.meta.env.VITE_API_URL||'http://127.0.0.1:8000';
export type Analysis={time:number[];waveform:number[];frequencies:number[];spectrum_db:number[]};
export type Metrics={snr_db:number|null;mse:number;rms:number;peak:number};
export type AudioInfo={audio_id:string;filename:string;sample_rate:number;duration:number;samples:number;analysis:Analysis;metrics:Metrics};
export type Config={noise_type:string;noise_level:number;noise_frequency:number;filter_type:string;low_cut:number;high_cut:number;filter_order:number};
async function checked(r:Response){if(!r.ok){let msg=`Error HTTP ${r.status}`;try{msg=(await r.json()).detail||msg}catch{}throw new Error(msg)}return r}
export async function uploadWav(file:File):Promise<AudioInfo>{const f=new FormData();f.append('file',file);return (await checked(await fetch(`${BASE}/api/audio`,{method:'POST',body:f}))).json()}
export async function processAudio(id:string,c:Config){return (await checked(await fetch(`${BASE}/api/audio/${id}/process`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c)}))).json()}
export async function resetAudio(id:string){return (await checked(await fetch(`${BASE}/api/audio/${id}/reset`,{method:'POST'}))).json()}
export const downloadUrl=(id:string)=>`${BASE}/api/audio/${id}/download`;
export const streamUrl=(id:string)=>`${BASE}/api/audio/${id}/stream`;
