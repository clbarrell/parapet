if (new URLSearchParams(location.search).has('defence')) void import('./trial.ts')
else void import('./main.ts')
