import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

// Custom parser to read keys from .env INI format
let aptKey = '';
let kakaoJsKey = '';
let kakaoRestKey = '';

try {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    
    // Parse MOLIT key
    const aptMatch = envContent.match(/key\s*=\s*["']?([a-f0-9]+)["']?/i);
    if (aptMatch) aptKey = aptMatch[1];
    
    // Parse Kakao JS key (matches 'js_key', 'js key', 'kakao_js_key', etc., case-insensitive)
    const jsMatch = envContent.match(/js\s*[-_]?\s*key\s*=\s*["']?([a-f0-9]+)["']?/i);
    if (jsMatch) kakaoJsKey = jsMatch[1];
    
    // Parse Kakao REST key (matches 'rest_api', 'rest_aip', 'rest_aip_key', etc., case-insensitive)
    const restMatch = envContent.match(/rest\s*[-_]?\s*a[ip]{2}\s*[-_]?\s*(?:key)?\s*=\s*["']?([a-f0-9]+)["']?/i);
    if (restMatch) kakaoRestKey = restMatch[1];
  }
} catch (e) {
  console.error("Failed to read .env keys:", e);
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APT_API_KEY__: JSON.stringify(aptKey),
    __KAKAO_JS_KEY__: JSON.stringify(kakaoJsKey),
    __KAKAO_REST_KEY__: JSON.stringify(kakaoRestKey)
  },
  server: {
    proxy: {
      '/api-go': {
        target: 'http://apis.data.go.kr',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-go/, ''),
      }
    }
  }
})
