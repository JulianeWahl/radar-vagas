import './estilo.css';
import { esquemaPorta, gravarPorta, lerPorta } from './configuracoes';

const formulario = document.querySelector('form');
const campo = document.querySelector<HTMLInputElement>('#porta');
const erro = document.querySelector('#erro-porta');
const salvo = document.querySelector('#salvo');
if (!formulario || !campo || !erro || !salvo) throw new Error('Falta um elemento nas configurações.');

lerPorta()
  .then((porta) => {
    campo.value = String(porta);
  })
  .catch((motivo: unknown) => console.error('Preencher com o radar:', motivo));

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  salvo.textContent = '';
  const porta = esquemaPorta.safeParse(campo.value);
  if (!porta.success) {
    erro.textContent = porta.error.issues[0]?.message ?? 'Confira a porta.';
    campo.setAttribute('aria-invalid', 'true');
    campo.focus();
    return;
  }
  erro.textContent = '';
  campo.removeAttribute('aria-invalid');
  gravarPorta(porta.data)
    .then(() => {
      salvo.textContent = 'Salvo.';
    })
    .catch((motivo: unknown) => {
      console.error('Preencher com o radar:', motivo);
      erro.textContent = 'Não consegui salvar. Tente de novo.';
    });
});
