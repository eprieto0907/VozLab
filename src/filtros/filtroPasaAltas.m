function salida = filtroPasaAltas(senal, fs, frecuenciaCorte, orden)
% FILTROPASAALTAS Elimina componentes inferiores a la frecuencia de corte.

    if nargin < 4
        orden = 6;
    end

    if frecuenciaCorte <= 0 || frecuenciaCorte >= fs/2
        error('Frecuencia de corte no valida.');
    end

    [b, a] = butter(orden, frecuenciaCorte/(fs/2), 'high');

    salida = filtfilt(b, a, senal(:));

end