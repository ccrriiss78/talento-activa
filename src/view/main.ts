import './styles.css';
import { createApiClient } from './api-client';
import { arrancar } from './arranque';

const raiz = document.getElementById('app');
if (raiz) void arrancar(raiz, { api: createApiClient(), ruta: window.location.pathname, busqueda: window.location.search });
