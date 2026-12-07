function senalNormalizada = normalizarAudio(senal)
% NORMALIZARAUDIO Normaliza una señal entre -1 y 1.

    senal = double(senal);

    amplitudMaxima = max(abs(senal));

    if isempty(senal)
        error('La señal esta vacia.');
    end

    if amplitudMaxima == 0
        senalNormalizada = senal;
    else
        senalNormalizada = senal / amplitudMaxima;
    end

end