// The LLM layer picks a backend from the environment: an OpenAI-compatible endpoint (LLM_BASE_URL)
// for a closed network, otherwise the Anthropic cloud. Neither branch is reached here (no network).
import { afterEach, expect, test, vi } from 'vitest';
import { llmEndpoint, llmReady } from './llm.ts';

afterEach(() => vi.unstubAllEnvs());

test('no endpoint and no key: the model is not ready', () => {
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('LLM_BASE_URL', '');
  expect(llmEndpoint()).toBe(null);
  expect(llmReady()).toBe(false);
});

test('a cloud key alone makes it ready, still with no local endpoint', () => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test');
  vi.stubEnv('LLM_BASE_URL', '');
  expect(llmEndpoint()).toBe(null);
  expect(llmReady()).toBe(true);
});

test('LLM_BASE_URL selects the local endpoint, trailing slash trimmed, with its model and CA', () => {
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('LLM_BASE_URL', 'https://llm.internal/v1/');
  vi.stubEnv('LLM_API_KEY', 'key-123');
  vi.stubEnv('LLM_MODEL', 'qwen2.5');
  vi.stubEnv('LLM_CA_CERT', 'C:/certs/root.pem');
  expect(llmReady()).toBe(true);
  expect(llmEndpoint()).toEqual({
    baseUrl: 'https://llm.internal/v1',
    apiKey: 'key-123',
    model: 'qwen2.5',
    caCertPath: 'C:/certs/root.pem',
  });
});

test('the local endpoint defaults its model and needs no key or CA', () => {
  vi.stubEnv('LLM_BASE_URL', 'https://llm.internal/v1');
  vi.stubEnv('LLM_API_KEY', '');
  vi.stubEnv('LLM_MODEL', '');
  vi.stubEnv('LLM_CA_CERT', '');
  expect(llmEndpoint()).toEqual({
    baseUrl: 'https://llm.internal/v1',
    apiKey: '',
    model: 'qwen',
    caCertPath: null,
  });
});
