%% PRUEBAS VOZLAB
% Validacion inicial del motor de procesamiento digital.

clear;
clc;
close all;

%% 1. Generar señal de prueba

fs = 16000;

duracion = 3;

t = (0:1/fs:duracion-1/fs)';

% Señal compuesta de prueba
x = 0.6*sin(2*pi*250*t) + ...
    0.3*sin(2*pi*700*t) + ...
    0.15*sin(2*pi*1200*t);

fprintf('\n===== PRUEBA VOZLAB =====\n');

%% 2. Agregar ruido blanco

snrObjetivo = 5;

[y, ruido] = agregarRuido(x, fs, 'blanco', snrObjetivo);

snrInicial = calcularSNR(x, y);

fprintf('SNR inicial: %.2f dB\n', snrInicial);

%% 3. Aplicar filtro pasa-banda

senalFiltrada = filtroPasaBanda(y, fs, 100, 1500, 6);

snrFiltrada = calcularSNR(x, senalFiltrada);

mseFiltrada = calcularMSE(x, senalFiltrada);

%% 4. Aplicar sustraccion espectral

senalEspectral = sustraccionEspectral(y, ruido, 1);

snrEspectral = calcularSNR(x, senalEspectral);

mseEspectral = calcularMSE(x, senalEspectral);

%% 5. Mostrar resultados

fprintf('\n===== RESULTADOS =====\n');

fprintf('SNR inicial: %.2f dB\n', snrInicial);

fprintf('SNR filtro: %.2f dB\n', snrFiltrada);

fprintf('SNR sustraccion: %.2f dB\n', snrEspectral);

fprintf('\n');

fprintf('MSE filtro: %.6f\n', mseFiltrada);

fprintf('MSE sustraccion: %.6f\n', mseEspectral);

%% 6. Graficas comparativas

figure('Name', 'Comparacion VozLab', ...
       'NumberTitle', 'off');

subplot(3,1,1);

plot(t, x);

title('Señal original');

xlabel('Tiempo (s)');
ylabel('Amplitud');

grid on;

subplot(3,1,2);

plot(t, y);

title('Señal contaminada');

xlabel('Tiempo (s)');
ylabel('Amplitud');

grid on;

subplot(3,1,3);

plot(t, senalFiltrada);

title('Señal filtrada');

xlabel('Tiempo (s)');
ylabel('Amplitud');

grid on;

%% 7. Comparacion de resultados

figure('Name', 'Resultados de procesamiento');

bar([snrInicial, snrFiltrada, snrEspectral]);

set(gca, 'XTickLabel', ...
    {'Inicial', 'Pasa-banda', 'Sustraccion espectral'});

ylabel('SNR (dB)');

title('Comparacion de SNR');

grid on;

fprintf('\nPruebas finalizadas.\n');