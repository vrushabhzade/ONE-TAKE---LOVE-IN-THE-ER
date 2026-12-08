import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';

export default defineConfig(({ command }) => {
  if (command === 'build') {
    return {
      plugins: [react(), tailwind(), devvit()],
    };
  }
  return {
    root: 'src/client',
    publicDir: '../../public',
    plugins: [react(), tailwind()],
  };
});
