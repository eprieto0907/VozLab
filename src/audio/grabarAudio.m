function [senal, fs] = grabarAudio(duracion, fs)
% GRABARAUDIO Captura audio desde el microfono.
%
% Entradas:
%   duracion: tiempo de grabacion en segundos.
%   fs: frecuencia de muestreo.
%
% Salidas:
%   senal: audio capturado.
%   fs: frecuencia de muestreo.

    if duracion <= 0 || fs <= 0
        error('La duracion y la frecuencia deben ser positivas.');
    end

    grabadora = audiorecorder(fs, 16, 1);

    fprintf('Comenzando grabacion...\n');

    recordblocking(grabadora, duracion);

    senal = getaudiodata(grabadora, 'double');

    senal = normalizarAudio(senal);

    fprintf('Grabacion finalizada.\n');

end