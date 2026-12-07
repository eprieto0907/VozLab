function valorMSE = calcularMSE(original, procesada)
% CALCULARMSE Calcula el error cuadratico medio.

    original = original(:);
    procesada = procesada(:);

    if length(original) ~= length(procesada)
        error('Las señales deben tener la misma longitud.');
    end

    diferencia = original - procesada;

    valorMSE = mean(diferencia.^2);

end