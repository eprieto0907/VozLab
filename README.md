# 🎙️ VozLab
### Aplicación web para el análisis y la reducción de ruido en señales de voz

VozLab es una aplicación web académica que permite adquirir, visualizar, analizar y procesar señales de voz. Su propósito es explorar técnicas de procesamiento digital de señales para reducir el ruido presente en grabaciones de audio y estudiar sus efectos mediante representaciones gráficas y métricas cuantitativas.

La aplicación integra herramientas para cargar o grabar audio, analizar su comportamiento en los dominios temporal y frecuencial, generar diferentes tipos de ruido y aplicar filtros digitales.

---

## 📌 Características principales

- **Carga de audio:** importar archivos WAV desde el computador.
- **Grabación de voz:** adquirir señales directamente mediante el micrófono.
- **Visualización temporal:** observar la amplitud de la señal a lo largo del tiempo.
- **Análisis frecuencial:** estudiar la distribución de frecuencias mediante la Transformada Rápida de Fourier (FFT).
- **Generación de ruido:** añadir ruido blanco y ruido sinusoidal a una señal.
- **Filtrado digital:** aplicar filtros pasa-bajas, pasa-altas y pasa-banda.
- **Evaluación de resultados:** calcular SNR y MSE cuando se dispone de una señal de referencia limpia.
- **Exportación:** descargar el audio procesado en formato WAV.

---

## 🛠️ Tecnologías utilizadas

### Frontend

| Tecnología | Propósito |
|---|---|
| React | Construcción de la interfaz de usuario |
| TypeScript | Desarrollo con tipado estático |
| Vite | Entorno de desarrollo y construcción |
| Plotly.js | Visualización interactiva de señales y espectros |
| Web Audio API | Acceso y procesamiento de audio en el navegador |
| MediaRecorder API | Grabación de voz desde el micrófono |

### Backend

| Tecnología | Propósito |
|---|---|
| Python | Lenguaje de programación |
| FastAPI | Desarrollo de la API |
| NumPy | Operaciones numéricas y manipulación de señales |
| SciPy | Procesamiento digital y diseño de filtros |
| SoundFile | Lectura y escritura de archivos de audio |

---

## 🧠 Fundamentos del procesamiento

VozLab utiliza conceptos fundamentales del procesamiento digital de señales.

### Modelo de ruido aditivo

Una señal de voz contaminada se representa mediante:

\[
y[n] = x[n] + v[n]
\]

Donde:

- \(x[n]\): señal de voz original.
- \(v[n]\): ruido añadido.
- \(y[n]\): señal de voz contaminada.

El objetivo del procesamiento es obtener una señal que conserve la información de voz y reduzca, en la medida de lo posible, el ruido.

### Análisis frecuencial

La FFT permite transformar una señal desde el dominio temporal al dominio de la frecuencia. Esto facilita identificar los componentes frecuenciales presentes en el audio y estudiar el comportamiento de los filtros.

### Filtros digitales

VozLab contempla tres tipos de filtros:

- **Pasa-bajas:** permite el paso de frecuencias inferiores a una frecuencia de corte.
- **Pasa-altas:** permite el paso de frecuencias superiores a una frecuencia de corte.
- **Pasa-banda:** permite el paso de frecuencias comprendidas dentro de un intervalo determinado.

---

## 🏗️ Arquitectura general

La aplicación utiliza una arquitectura cliente-servidor dividida en dos componentes principales:

```text
                 USUARIO
                    |
                    v
          +-------------------+
          |     FRONTEND      |
          |                   |
          | React + TypeScript|
          |       Vite        |
          |      Plotly       |
          +-------------------+
                    |
              Solicitudes HTTP
                    |
                    v
          +-------------------+
          |      BACKEND      |
          |                   |
          |      FastAPI      |
          |      NumPy        |
          |      SciPy        |
          |     SoundFile     |
          +-------------------+
                    |
                    v
          Procesamiento de audio
```

**Frontend:** proporciona la interfaz para cargar, grabar, visualizar y controlar el procesamiento de las señales.

**Backend:** recibe los archivos y las solicitudes de procesamiento, ejecuta las operaciones correspondientes y devuelve los resultados al frontend.

---

## ⚙️ Requisitos previos

Antes de instalar el proyecto, asegúrate de tener:

- Python 3 instalado.
- Node.js y npm instalados.
- Git instalado para clonar el repositorio.

Puedes comprobar las instalaciones desde PowerShell:

```powershell
python --version
node --version
npm --version
git --version
```

---

## 🚀 Instalación y ejecución

### 1. Clonar el repositorio

```powershell
git clone [https://github.com/Cam152/VozLab.git](https://github.com/eprieto0907/VozLab)
```

Entrar en la carpeta del proyecto:

```powershell
cd VozLab
```

### 2. Configurar el backend

Entrar en la carpeta:

```powershell
cd backend
```

Crear el entorno virtual:

```powershell
py -m venv .venv
```

Activarlo:

```powershell
.\.venv\Scripts\Activate.ps1
```

Actualizar pip:

```powershell
python -m pip install --upgrade pip
```

Instalar las dependencias:

```powershell
pip install -r requirements.txt
```

Iniciar el servidor:

```powershell
python -m uvicorn app.main:app --reload
```

El backend estará disponible en:

- API: http://127.0.0.1:8000
- Documentación interactiva: http://127.0.0.1:8000/docs

### 3. Configurar el frontend

Abre una segunda terminal de PowerShell.

Desde la carpeta raíz del proyecto, ejecuta:

```powershell
cd frontend
```

Instalar las dependencias:

```powershell
npm install
```

Iniciar el servidor de desarrollo:

```powershell
npm run dev
```

El frontend estará disponible en:

http://localhost:5173

**Importante:** ambos servidores deben permanecer ejecutándose mientras utilizas la aplicación.

---

## 🎧 Formato de audio

La primera versión de VozLab trabaja con las siguientes características:

| Característica | Especificación |
|---|---|
| Formato | WAV |
| Codificación | PCM |
| Canales | Mono o estéreo |
| Tamaño máximo | 30 MB |
| Grabación | Desde el micrófono del navegador |

Las grabaciones realizadas desde el navegador se convierten a formato WAV antes de enviarse al backend.

---

## 📊 Evaluación del procesamiento

Para analizar el comportamiento de los filtros, VozLab contempla dos métricas principales:

### Relación señal-ruido (SNR)

La SNR permite evaluar la proporción entre la potencia de la señal útil y la potencia del ruido.

\[
SNR = 10\log_{10}\left(\frac{P_{\text{señal}}}{P_{\text{ruido}}}\right)
\]

Un valor mayor indica una relación más favorable entre señal y ruido.

### Error cuadrático medio (MSE)

El MSE mide la diferencia promedio al cuadrado entre dos señales:

\[
MSE = \frac{1}{N}\sum_{n=0}^{N-1}(x[n]-\hat{x}[n])^2
\]

Un valor menor indica una diferencia numérica menor respecto a la referencia.

### Consideración sobre las métricas

La SNR y el MSE requieren una señal de referencia limpia para evaluar correctamente los resultados.

- Cuando VozLab añade ruido a una señal original, conserva la referencia limpia para realizar las comparaciones.
- Cuando se carga una grabación externa sin una referencia limpia, estas métricas se muestran como no disponibles.

Por esta razón, no se deben interpretar las métricas como una evaluación objetiva de mejora cuando no existe una señal de referencia adecuada.

---

## 🎯 Propósito académico

VozLab busca integrar conceptos teóricos de procesamiento digital de señales con una aplicación práctica e interactiva.

El proyecto permite estudiar:

- Representación de señales discretas.
- Análisis en los dominios temporal y frecuencial.
- Transformada de Fourier.
- Generación y comportamiento del ruido.
- Diseño y aplicación de filtros digitales.
- Evaluación cuantitativa del procesamiento de audio.

De esta manera, se facilita la experimentación y la comprensión de los principios utilizados en el análisis y la reducción de ruido en señales de voz.

---

**VozLab — Análisis, procesamiento y reducción de ruido en señales de voz.**
