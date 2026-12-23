// Archivos que suelen llevar claves. Mira solo el nombre: es un aviso, no una garantía.
const NAMES = /^(\.env(\..+)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|\.htpasswd|id_(rsa|dsa|ecdsa|ed25519)|credentials(\.json)?|secrets?\.(json|ya?ml|toml|ini)|service-?account.*\.json|.+\.(pem|key|p12|pfx|jks|keystore|kdbx))$/i;
const SAMPLES = /\.(example|sample|template|dist)$/i;
export const risky = path => { const name = path.split('/').pop(); return NAMES.test(name) && !SAMPLES.test(name); };
