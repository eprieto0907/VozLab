function [senal, fs] = cargarAudio(rutaArchivo)
% CARGARAUDIO Importa un archivo WAV.
%
% Entradas:
%   rutaArchivo: ubicacion del archivo WAV.
%
% Salidas:
%   senal: señal de audio mono normalizada.
%   fs: frecuencia de muestreo.

    if ~isfile(rutaArchivo)
        error('El archivo especificado no existe.');
    end

    [senal, fs] = audioread(rutaArchivo);

    % Convertir audio estereo a mono
    if size(senal, 2) > 1
        senal = mean(senal, 2);
    end

    % Normalizar señal
    senal = normalizarAudio(senal);

    fprintf('Audio cargado correctamente.\n');
    fprintf('Frecuencia de muestreo: %d Hz\n', fs);
    fprintf('Numero de muestras: %d\n', length(senal));
    fprintf('Duracion: %.2f segundos\n', length(senal)/fs);

end