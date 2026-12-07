function salida = filtroPasaBajas(senal, fs, frecuenciaCorte, orden)
% FILTROPASABAJA Elimina componentes superiores a la frecuencia de corte.

    if nargin < 4
        orden = 6;
    end

    if frecuenciaCorte <= 0 || frecuenciaCorte >= fs/2
        error('Frecuencia de corte no valida.');
    end

    [b, a] = butter(orden, frecuenciaCorte/(fs/2), 'low');

    salida = filtfilt(b, a, senal(:));

end