import { describe, it, expect } from 'vitest';
import { loadConfig, envFileFor } from '../../src/model/config';

describe('loadConfig', () => {
  it('exige DATABASE_URL', () => {
    expect(() => loadConfig({})).toThrow('DATABASE_URL');
  });
  it('aplica valores por defecto en desarrollo', () => {
    const c = loadConfig({ DATABASE_URL: 'postgres://x' });
    expect(c).toMatchObject({ databaseUrl: 'postgres://x', port: 3000, production: false, baseUrl: 'http://localhost:3000' });
  });
  it('lee puerto, URL pública y producción del entorno', () => {
    const c = loadConfig({ DATABASE_URL: 'postgres://x', PORT: '8080', APP_BASE_URL: 'https://app.example.org/', NODE_ENV: 'production' });
    expect(c).toMatchObject({ port: 8080, production: true, baseUrl: 'https://app.example.org' });
  });
  it('rechaza un puerto no válido', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x', PORT: 'abc' })).toThrow('PORT');
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x', PORT: '70000' })).toThrow('PORT');
  });
});

describe('envFileFor', () => {
  it('.env en producción y .env.local en desarrollo', () => {
    expect(envFileFor('production')).toBe('.env');
    expect(envFileFor(undefined)).toBe('.env.local');
    expect(envFileFor('development')).toBe('.env.local');
  });
});
