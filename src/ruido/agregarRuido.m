function [senalRuidosa, ruido] = agregarRuido(senal, fs, tipo, snrObjetivo, frecuencia)
% AGREGARRUIDO Contamina una señal con diferentes tipos de ruido.
%
% Tipos disponibles:
%   'blanco'
%   'sinusoidal'
%   'banda'
%
% Entradas:
%   senal: señal original.
%   fs: frecuencia de muestreo.
%   tipo: tipo de ruido.
%   snrObjetivo: SNR deseada en dB.
%   frecuencia: frecuencia del ruido sinusoidal en Hz.
%
% Salidas:
%   senalRuidosa: señal contaminada.
%   ruido: ruido agregado.

    senal = senal(:);

    N = length(senal);

    if N == 0 || fs <= 0
        error('Parametros de entrada invalidos.');
    end

    if ~isfinite(snrObjetivo)
        error('La SNR debe ser un valor finito.');
    end

    potenciaSenal = mean(senal.^2);

    if potenciaSenal == 0
        error('No se puede agregar ruido a una señal silenciosa.');
    end

    % Generar ruido base
    switch lower(tipo)

        case 'blanco'

            ruidoBase = randn(N, 1);

        case 'sinusoidal'

            if nargin < 5 || isempty(frecuencia)
                frecuencia = 1000;
            end

            if frecuencia <= 0 || frecuencia >= fs/2
                error('La frecuencia debe estar entre 0 y fs/2.');
            end

            tiempo = (0:N-1)' / fs;

            ruidoBase = sin(2*pi*frecuencia*tiempo);

        case 'banda'

            % Ruido blanco filtrado entre 300 y 3400 Hz
            limiteInferior = 300;
            limiteSuperior = min(3400, fs/2*0.95);

            if limiteSuperior <= limiteInferior
                error('La frecuencia de muestreo es insuficiente para este ruido.');
            end

            ruidoBase = randn(N, 1);

            filtro = designfilt('bandpassiir', ...
                'FilterOrder', 6, ...
                'HalfPowerFrequency1', limiteInferior, ...
                'HalfPowerFrequency2', limiteSuperior, ...
                'SampleRate', fs);

            ruidoBase = filtfilt(filtro, ruidoBase);

        otherwise

            error('Tipo de ruido no reconocido.');

    end

    % Ajustar potencia del ruido para alcanzar la SNR deseada
    potenciaBase = mean(ruidoBase.^2);

    if potenciaBase == 0
        error('El ruido generado tiene potencia nula.');
    end

    potenciaRuidoDeseada = potenciaSenal / (10^(snrObjetivo/10));

    ruido = ruidoBase * sqrt(potenciaRuidoDeseada/potenciaBase);

    % Crear señal contaminada
    senalRuidosa = senal + ruido;

end