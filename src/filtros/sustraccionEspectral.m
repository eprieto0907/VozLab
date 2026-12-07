function salida = sustraccionEspectral(senalRuidosa, ruidoEstimado, alfa)
% SUSTRACCIONESPECTRAL Reduce ruido mediante sustraccion espectral.
%
% Entradas:
%   senalRuidosa: señal contaminada.
%   ruidoEstimado: estimacion del ruido.
%   alfa: factor de sustraccion.
%
% Salida:
%   salida: señal procesada.

    senalRuidosa = senalRuidosa(:);
    ruidoEstimado = ruidoEstimado(:);

    if length(senalRuidosa) ~= length(ruidoEstimado)
        error('Las señales deben tener la misma longitud.');
    end

    if alfa < 0
        error('El factor alfa no puede ser negativo.');
    end

    N = length(senalRuidosa);

    % FFT de ambas señales
    Y = fft(senalRuidosa);
    V = fft(ruidoEstimado);

    % Magnitudes y fase
    magnitudY = abs(Y);
    magnitudV = abs(V);

    faseY = angle(Y);

    % Sustraccion espectral
    magnitudEstimada = max(magnitudY - alfa*magnitudV, 0);

    % Reconstruccion espectral
    espectroEstimado = magnitudEstimada .* exp(1i*faseY);

    salidaCompleja = ifft(espectroEstimado);

    salida = real(salidaCompleja);

end