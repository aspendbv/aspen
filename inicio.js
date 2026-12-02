import { iniciarPagina } from "./layout.js";
import { listarEventos, eventoHTML, hojeISO } from "./utils.js";

iniciarPagina("inicio");

const alvo = document.getElementById("eventosHome");
const vazio = `<p class="vazio">Em breve novas datas. Acompanhe também pelo Instagram @clubeaspen.</p>`;

try {
  const proximos = (await listarEventos()).filter((e) => e.data >= hojeISO()).slice(0, 3);
  alvo.innerHTML = proximos.length ? proximos.map(eventoHTML).join("") : vazio;
} catch (erro) {
  console.error("Erro ao carregar eventos:", erro);
  alvo.innerHTML = vazio;
}
