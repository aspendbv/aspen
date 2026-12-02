import { iniciarPagina } from "./layout.js";
import { listarEventos, eventoHTML, hojeISO } from "./utils.js";

iniciarPagina("atividades");

const proximosEl = document.getElementById("eventosProximos");

try {
  const todos = await listarEventos();
  const hoje = hojeISO();
  const proximos = todos.filter((e) => e.data >= hoje);
  const passados = todos.filter((e) => e.data < hoje).reverse().slice(0, 6);

  proximosEl.innerHTML = proximos.length
    ? proximos.map(eventoHTML).join("")
    : `<p class="vazio">Nenhum evento marcado por enquanto. Acompanhe pelo Instagram @clubeaspen.</p>`;

  if (passados.length) {
    document.getElementById("eventosPassados").innerHTML = passados.map(eventoHTML).join("");
    document.getElementById("blocoPassados").hidden = false;
  }
} catch (erro) {
  console.error("Erro ao carregar eventos:", erro);
  proximosEl.innerHTML = `<p class="vazio">Não foi possível carregar a agenda agora.</p>`;
}
