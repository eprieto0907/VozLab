function valorSNR = calcularSNR(original, procesada)
% CALCULARSNR Calcula la relacion señal-ruido en decibelios.

    original = original(:);
    procesada = procesada(:);

    if length(original) ~= length(procesada)
        error('Las señales deben tener la misma longitud.');
    end

    errorSenal = original - procesada;

    potenciaOriginal = sum(original.^2);
    potenciaError = sum(errorSenal.^2);

    if potenciaOriginal == 0
        error('La señal original no puede tener potencia nula.');
    end

    if potenciaError == 0
        valorSNR = Inf;
    else
        valorSNR = 10*log10(potenciaOriginal/potenciaError);
    end

end