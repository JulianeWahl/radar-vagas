/* global document */
// Marca na página se algo tentou enviar ou avançar o formulário. O teste confere que nada mudou.
for (const formulario of document.querySelectorAll('form')) {
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    document.body.dataset.enviado = 'sim';
  });
}
for (const botao of document.querySelectorAll('button, input[type="submit"]')) {
  botao.addEventListener('click', () => {
    document.body.dataset.clicado = 'sim';
  });
}
