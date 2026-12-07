function [frecuencias, magnitud] = calcularFFT(senal, fs)
% CALCULARFFT Calcula el espectro de magnitud de una señal.
%
% Entradas:
%   senal: señal de entrada.
%   fs: frecuencia de muestreo.
%
% Salidas:
%   frecuencias: eje de frecuencias en Hz.
%   magnitud: espectro de magnitud unilateral.

    senal = senal(:);

    N = length(senal);

    if N == 0 || fs <= 0
        error('La señal o frecuencia de muestreo no son validas.');
    end

    % Transformada de Fourier
    espectro = fft(senal);

    % Espectro unilateral
    numeroPuntos = floor(N/2) + 1;

    magnitud = abs(espectro(1:numeroPuntos)) / N;

    if rem(N, 2) == 0
        if numeroPuntos > 2
            magnitud(2:end-1) = 2*magnitud(2:end-1);
        end
    else
        if numeroPuntos > 1
            magnitud(2:end) = 2*magnitud(2:end);
        end
    end

    % Eje de frecuencias
    frecuencias = (0:numeroPuntos-1)' * fs/N;

end