function graficarSenal(senal, fs, nombre)
% GRAFICARSENAL Muestra la señal en tiempo y frecuencia.

    senal = senal(:);

    tiempo = (0:length(senal)-1)' / fs;

    [frecuencias, magnitud] = calcularFFT(senal, fs);

    figure('Name', nombre, 'NumberTitle', 'off');

    subplot(2,1,1);

    plot(tiempo, senal);

    title([nombre ' - Dominio temporal']);
    xlabel('Tiempo (s)');
    ylabel('Amplitud');

    grid on;

    subplot(2,1,2);

    plot(frecuencias, magnitud);

    title([nombre ' - Dominio frecuencial']);
    xlabel('Frecuencia (Hz)');
    ylabel('Magnitud');

    grid on;

end