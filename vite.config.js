import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Todos os ícones num arquivo só: sem isso, cada página baixava dezenas de arquivos pequenos
            // (um por ícone), o que atrasa bastante em internet de celular
            { name: 'icones', test: /node_modules[\\/]lucide-react/ },
          ],
        },
      },
    },
  },
})
