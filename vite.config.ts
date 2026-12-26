import {defineConfig} from 'vite'
export default defineConfig(({mode})=>({
  build:{
    outDir:mode==='web'?'docs':'dist',
    assetsInlineLimit:mode==='web'?0:50_000_000,
    cssCodeSplit:false,modulePreload:false,target:'es2022',chunkSizeWarningLimit:mode==='web'?1600:20000
  }
}))

