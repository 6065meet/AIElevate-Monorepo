import { copyFileSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import svgr from 'vite-plugin-svgr'

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    tsconfigPaths: true
  },
  build: {
    //Specifies that the output of the build will be a library.
    lib: {
      //Defines the entry point for the library build. It resolves
      //to src/index.ts,indicating that the library starts from this file.
      entry: [path.resolve(__dirname, 'index.ts')],
      name: 'Ailevate Design System',
      //A function that generates the output file
      //name for different formats during the build
      fileName: (format, entryName) => `${entryName}.${format}.js`,
      cssFileName: 'index'
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react-aria-components'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-aria-components': 'reactAriaComponents'
        }
      }
    },
    //Generates sourcemaps for the built files,
    //aiding in debugging.
    sourcemap: true,
    //Clears the output directory before building.
    emptyOutDir: true,
    cssMinify: true,
    // Copy CSS files to dist folder
    copyPublicDir: false
  },
  plugins: [
    react(),
    svgr(),
    dts({
      rollupTypes: true,
      tsconfigPath: './tsconfig.app.json'
    }),
    // Custom plugin to copy CSS files
    {
      name: 'copy-css-files',
      writeBundle() {
        // Copy tailwind.css to dist folder
        copyFileSync(
          path.resolve(__dirname, 'tailwind.css'),
          path.resolve(__dirname, '../dist/tailwind.css')
        )
      }
    }
  ]
})
