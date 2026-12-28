// A local development server must never serve player data.
export default {
  base: './',
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
        '**/.revline-data/**'
      ]
    }
  }
}
