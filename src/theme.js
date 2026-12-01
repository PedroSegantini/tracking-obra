try {
  const theme = localStorage.getItem('obra-theme')
  document.documentElement.dataset.theme = ['light', 'dark'].includes(theme) ? theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
} catch {}
