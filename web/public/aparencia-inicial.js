(() => {
  try {
    const salvo = JSON.parse(localStorage.getItem('dayflow:aparencia') || 'null');
    if (!salvo?.aparencia) return;
    const a = salvo.aparencia;
    const raiz = document.documentElement;
    const escuro = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    if (a.tema === 'claro') raiz.dataset.theme = 'light';
    if (a.tema === 'escuro') raiz.dataset.theme = 'dark';
    raiz.dataset.esc =
      a.tema === 'automatico'
        ? escuro
          ? 'dark'
          : 'light'
        : a.tema === 'escuro'
          ? 'dark'
          : 'light';
    raiz.dataset.fundo = a.fundo === 'imagem' ? 'aurora' : a.fundo;
    Object.entries(salvo.variaveis || {}).forEach(([k, v]) => raiz.style.setProperty(k, String(v)));
  } catch (_) {}
})();
