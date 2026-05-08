# WHISPER - Advanced Modulation Synthesizer

**WHISPER** es un sintetizador avanzado basado en web que utiliza la API de Web Audio para ofrecer una experiencia sonora profunda y versátil. Especializado en técnicas de modulación, permite a los usuarios explorar texturas que van desde bajos profundos hasta paisajes sonoros etéreos y ruidosos.

![Aesthetic](https://img.shields.io/badge/Aesthetic-Industrial-blueviolet)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)

## 🚀 Características Principales

### 🎹 Generación de Sonido y Modulación
- **Tres Modos de Síntesis**: 
  - **AM (Amplitude Modulation)**: Modulación de la amplitud del portador.
  - **RING MOD (Ring Modulation)**: Multiplicación de señales para armónicos complejos.
  - **FM (Frequency Modulation)**: Modulación de frecuencia clásica para tonos metálicos y brillantes.
- **Osciladores Duales**: Configuración independiente para la **Portadora** (Carrier) y la **Moduladora** (Modulator) con formas de onda Seno, Sierra, Triangular y Pulso.
- **Generador de Ruido**: Selección entre Ruido Rosa y Blanco para texturas atmosféricas.

### 🎛️ Control y Procesamiento
- **Envolvente ADSR**: Control total sobre el Ataque, Decaimiento, Sostenido y Liberación de la amplitud.
- **Sección de Filtros**: Filtros de Pasos Altos (HP), Notch y Pasos de Banda (BP) con control de frecuencia de corte (FC) y resonancia (Q).
- **Efectos Integrados**: LFO para modulación rítmica y una Reverb espacial para añadir profundidad.
- **Master Volume**: Control de ganancia final para prevenir saturaciones.

### 🖥️ Interfaz Industrial y Visualización
- **Studio Monitors**: Visualizadores dinámicos que reaccionan en tiempo real a la salida de audio, simulando el movimiento de altavoces físicos.
- **Panel de E/S Realista**: Diseño estético que incluye puertos MIDI y Audio Jacks simulados.
- **Teclado Interactivo**: Soporta entrada táctil, click del ratón y mapeo de teclado (Teclas A-L).

## 🛠️ Tecnologías Utilizadas

- **React**: Arquitectura de componentes para la interfaz.
- **TypeScript**: Tipado estricto para una lógica de audio robusta.
- **Vite**: Entorno de desarrollo rápido.
- **Web Audio API**: Motor de audio de alto rendimiento nativo del navegador.
- **Lucide React**: Iconografía moderna y minimalista.

## 📦 Instalación y Ejecución

1. Clona el repositorio:
   ```bash
   git clone <url-del-repositorio>
   ```
2. Instala las dependencias:
   ```bash
   npm install
   ```
3. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## 📜 Créditos

Desarrollado por **Juan Sanz** bajo el sello de **Grull Picture Web**.
© 2024 - Todos los derechos reservados.

---
[Volver al Estudio](https://phantomstudio-five.vercel.app/)
