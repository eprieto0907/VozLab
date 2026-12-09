import {useEffect,useRef,useState} from 'react';
import Plot from 'react-plotly.js';
import {Analysis,AudioInfo,Config,Metrics,downloadUrl,streamUrl,processAudio,resetAudio,uploadWav} from './api';

const initial:Config={noise_type:'none',noise_level:.25,noise_frequency:440,filter_type:'none',low_cut:200,high_cut:3400,filter_order:4};
function wavBlob(b:AudioBuffer){
 const ch=b.numberOfChannels,n=b.length,rate=b.sampleRate,data=new Float32Array(n*ch);
 for(let c=0;c<ch;c++){const a=b.getChannelData(c);for(let i=0;i<n;i++)data[i*ch+c]=a[i]}
 const ab=new ArrayBuffer(44+data.length*2),v=new DataView(ab);
 const str=(o:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,36+data.length*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,rate,true);v.setUint32(28,rate*ch*2,true);
 v.setUint16(32,ch*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,data.length*2,true);
 let o=44;for(const x of data){const s=Math.max(-1,Math.min(1,x));v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}
 return new Blob([ab],{type:'audio/wav'});
}
function Metric({title,value,sub}:{title:string;value:string;sub:string}){return <div className="metric"><small>{title}</small><strong>{value}</strong><span>{sub}</span></div>}

export default function App(){
 const [audio,setAudio]=useState<AudioInfo|null>(null),[plot,setPlot]=useState<Analysis|null>(null),[metrics,setMetrics]=useState<Metrics|null>(null);
 const [cfg,setCfg]=useState<Config>(initial),[busy,setBusy]=useState(false),[recording,setRecording]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState('Carga un WAV o graba una muestra.'),[playbackVersion,setPlaybackVersion]=useState(0);
 const recorder=useRef<MediaRecorder|null>(null),chunks=useRef<Blob[]>([]),stream=useRef<MediaStream|null>(null);
 useEffect(()=>()=>stream.current?.getTracks().forEach(t=>t.stop()),[]);
 const set=(k:keyof Config,v:string|number)=>setCfg(p=>({...p,[k]:v}));
 async function load(file:File){setBusy(true);setError('');try{const a=await uploadWav(file);setAudio(a);setPlot(a.analysis);setMetrics(a.metrics);setCfg(initial);setPlaybackVersion(v=>v+1);setStatus(`Audio cargado: ${a.filename}`)}catch(e){setError(e instanceof Error?e.message:'Error al cargar')}finally{setBusy(false)}}
 async function start(){setError('');try{const s=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=s;const r=new MediaRecorder(s);recorder.current=r;chunks.current=[];r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data)};r.onstop=async()=>{try{const blob=new Blob(chunks.current,{type:r.mimeType});const ctx=new AudioContext();const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());await load(new File([wavBlob(decoded)],'grabacion_vozlab.wav',{type:'audio/wav'}));await ctx.close()}catch(e){setError(`No se pudo convertir la grabación: ${e instanceof Error?e.message:'error'}`)}finally{s.getTracks().forEach(t=>t.stop());stream.current=null}};r.start();setRecording(true);setStatus('Grabando…')}catch(e){setError(`No se pudo acceder al micrófono: ${e instanceof Error?e.message:'permiso denegado'}`)}}
 function stop(){recorder.current?.stop();setRecording(false);setStatus('Procesando grabación…')}
 async function apply(){if(!audio)return;setBusy(true);setError('');try{const r=await processAudio(audio.audio_id,cfg);setPlot(r.analysis);setMetrics(r.metrics);setPlaybackVersion(v=>v+1);setStatus('Procesado desde el audio original.')}catch(e){setError(e instanceof Error?e.message:'Error de procesamiento')}finally{setBusy(false)}}
 async function reset(){if(!audio)return;setBusy(true);setError('');try{const r=await resetAudio(audio.audio_id);setPlot(r.analysis);setMetrics(r.metrics);setCfg(initial);setPlaybackVersion(v=>v+1);setStatus('Se restauró el audio original.')}catch(e){setError(e instanceof Error?e.message:'Error al restaurar')}finally{setBusy(false)}}
 const fmt=(n:number|null,d=4)=>n===null?'N/D':n.toFixed(d);
 const chartLayout={autosize:true,height:255,margin:{l:48,r:12,t:10,b:42},paper_bgcolor:'rgba(0,0,0,0)',plot_bgcolor:'rgba(0,0,0,0)',font:{color:'#9fb0c4'},xaxis:{gridcolor:'#26384c'},yaxis:{gridcolor:'#26384c'}};
 return <main className="shell">
  <header><div className="logo">V</div><div><b>VozLab</b><small>Laboratorio interactivo de señales de voz</small></div><span className="pill">DSP · AUDIO</span></header>
  <section className="hero"><label>PROCESAMIENTO DIGITAL DE SEÑALES</label><h1>Explora tu voz.<br/><em>Entiende el sonido.</em></h1><p>Visualiza señales, experimenta con ruido y filtros digitales, y compara los resultados desde una misma herramienta.</p></section>
  <div className="layout">
   <aside className="panel">
    <div className="heading"><i>01</i><div><b>Entrada de audio</b><small>Sube un WAV o graba con tu micrófono.</small></div></div>
    <label className="upload">↑<b>Seleccionar archivo WAV</b><small>Formato WAV · mono o estéreo</small><input type="file" accept=".wav,audio/wav" disabled={busy||recording} onChange={e=>e.target.files?.[0]&&load(e.target.files[0])}/></label>
    <div className="or">o</div><button className="btn secondary wide" disabled={busy||recording} onClick={start}>● Grabar voz</button>
    {recording&&<button className="btn danger wide" onClick={stop}>■ Detener grabación</button>}
    {audio&&<div className="file"><b>WAV</b><div><strong>{audio.filename}</strong><small>{audio.sample_rate.toLocaleString()} Hz · {audio.duration.toFixed(2)} s · {audio.samples.toLocaleString()} muestras</small></div></div>}
    {audio&&<div className="playback"><label>Escucha el audio actual</label><audio key={playbackVersion} controls preload="metadata" src={streamUrl(audio.audio_id)}>Tu navegador no admite la reproducción de audio.</audio><small>El reproductor se actualiza al aplicar filtros o restablecer el original.</small></div>}
    <div className="heading subhead"><i>02</i><div><b>Procesamiento</b><small>Configura ruido y filtrado.</small></div></div>
    <div className="field"><label>Tipo de ruido</label><select value={cfg.noise_type} onChange={e=>set('noise_type',e.target.value)}><option value="none">Sin ruido</option><option value="white">Ruido blanco</option><option value="sinusoidal">Ruido sinusoidal</option></select></div>
    {cfg.noise_type!=='none'&&<><div className="field"><label>Intensidad <b>{cfg.noise_level.toFixed(2)}</b></label><input type="range" min="0" max="1" step=".05" value={cfg.noise_level} onChange={e=>set('noise_level',Number(e.target.value))}/></div>{cfg.noise_type==='sinusoidal'&&<div className="field"><label>Frecuencia del tono (Hz)</label><input type="number" value={cfg.noise_frequency} onChange={e=>set('noise_frequency',Number(e.target.value))}/></div>}</>}
    <div className="field"><label>Filtro digital</label><select value={cfg.filter_type} onChange={e=>set('filter_type',e.target.value)}><option value="none">Sin filtro</option><option value="lowpass">Pasa-bajas</option><option value="highpass">Pasa-altas</option><option value="bandpass">Pasa-banda</option></select></div>
    {(cfg.filter_type==='highpass'||cfg.filter_type==='bandpass')&&<div className="field"><label>Frecuencia inferior / corte (Hz)</label><input type="number" value={cfg.low_cut} onChange={e=>set('low_cut',Number(e.target.value))}/></div>}
    {(cfg.filter_type==='lowpass'||cfg.filter_type==='bandpass')&&<div className="field"><label>Frecuencia superior / corte (Hz)</label><input type="number" value={cfg.high_cut} onChange={e=>set('high_cut',Number(e.target.value))}/></div>}
    {cfg.filter_type!=='none'&&<div className="field"><label>Orden del filtro</label><select value={cfg.filter_order} onChange={e=>set('filter_order',Number(e.target.value))}>{[2,3,4,5,6,8,10].map(n=><option key={n}>{n}</option>)}</select></div>}
    <button className="btn primary wide" disabled={!audio||busy} onClick={apply}>{busy?'Procesando…':'Aplicar procesamiento'}</button>
    <button className="btn ghost wide" disabled={!audio||busy} onClick={reset}>↺ Restablecer original</button>
    {audio&&<a className="btn download wide" href={downloadUrl(audio.audio_id)}>↓ Descargar audio procesado</a>}
    <p className="hint">Cada cambio se calcula desde el audio original; el ruido y los filtros no se acumulan.</p>
   </aside>
   <section className="right">
    <div className="panel chartpanel"><div className="heading"><i>03</i><div><b>Análisis de la señal</b><small>Representación temporal y frecuencial.</small></div></div>
    {plot?<div className="charts"><div className="chart"><b>Dominio del tiempo</b><small>Amplitud vs. tiempo</small><Plot data={[{x:plot.time,y:plot.waveform,type:'scatter',mode:'lines',line:{color:'#43c4ce',width:1}}]} layout={{...chartLayout,xaxis:{...chartLayout.xaxis,title:'Tiempo (s)'},yaxis:{...chartLayout.yaxis,title:'Amplitud'}}} config={{responsive:true,displaylogo:false}} style={{width:'100%'}}/></div>
    <div className="chart"><b>Dominio de la frecuencia</b><small>Magnitud espectral (dB)</small><Plot data={[{x:plot.frequencies,y:plot.spectrum_db,type:'scatter',mode:'lines',line:{color:'#9987f5',width:1.2}}]} layout={{...chartLayout,xaxis:{...chartLayout.xaxis,title:'Frecuencia (Hz)'},yaxis:{...chartLayout.yaxis,title:'Magnitud (dB)'}}} config={{responsive:true,displaylogo:false}} style={{width:'100%'}}/></div></div>
    :<div className="empty"><span>∿</span><b>Tu señal aparecerá aquí</b><small>Carga un WAV o realiza una grabación para comenzar.</small></div>}</div>
    <div className="panel metricpanel"><div className="heading"><i>04</i><div><b>Métricas de evaluación</b><small>Comparación con la señal original.</small></div></div>
    <div className="metrics"><Metric title="SNR" value={metrics?.snr_db==null?'N/D':`${fmt(metrics.snr_db,2)} dB`} sub="Relación señal-ruido"/><Metric title="MSE" value={metrics?fmt(metrics.mse,6):'—'} sub="Error cuadrático medio"/><Metric title="RMS" value={metrics?fmt(metrics.rms):'—'} sub="Valor eficaz"/><Metric title="Pico" value={metrics?fmt(metrics.peak):'—'} sub="Amplitud máxima"/></div>
    <p className="hint">SNR y MSE se calculan respecto al audio original cargado. Si el archivo ya contiene ruido, no representan una comparación contra una voz ideal sin ruido.</p></div>
    <div className="status">● {error?<span className="error">{error}</span>:status}</div>
   </section>
  </div>
  <footer><b>VozLab</b> · Proyecto académico · Universidad Nacional de Colombia <span>Análisis · Ruido · Filtrado</span></footer>
 </main>
}
