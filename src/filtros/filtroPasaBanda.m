function salida = filtroPasaBanda(senal, fs, frecuenciaInferior, frecuenciaSuperior, orden)
% FILTROPASABANDA Conserva componentes dentro de una banda de frecuencias.

    if nargin < 5
        orden = 6;
    end

    if frecuenciaInferior <= 0 || ...
       frecuenciaSuperior >= fs/2 || ...
       frecuenciaInferior >= frecuenciaSuperior

        error('Rango de frecuencias no valido.');

    end

    frecuenciasNormalizadas = [
        frecuenciaInferior frecuenciaSuperior
    ] / (fs/2);

    [b, a] = butter(orden, frecuenciasNormalizadas, 'bandpass');

    salida = filtfilt(b, a, senal(:));

end