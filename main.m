%% VOZLAB - Archivo principal
% Proyecto de procesamiento digital de voz

clear;
clc;
close all;

% Obtener directorio principal
carpetaPrincipal = fileparts(mfilename('fullpath'));

% Agregar subcarpetas al path
addpath(genpath(fullfile(carpetaPrincipal, 'src')));

% Crear carpetas necesarias si no existen
carpetas = {
    'audio/originales'
    'audio/procesados'
    'resultados'
    'tests'
};

for i = 1:length(carpetas)
    ruta = fullfile(carpetaPrincipal, carpetas{i});

    if ~exist(ruta, 'dir')
        mkdir(ruta);
    end
end

fprintf('====================================\n');
fprintf('          VOZLAB INICIADO\n');
fprintf('====================================\n');

fprintf('Proyecto preparado correctamente.\n');