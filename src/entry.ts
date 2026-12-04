const mode = new URLSearchParams(location.search)
if (mode.has('defence') || mode.has('fort-life')) void import('./trial.ts')
else void import('./main.ts')
