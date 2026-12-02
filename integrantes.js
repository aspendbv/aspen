import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { iniciarPagina } from "./layout.js";
import { esc, nomeExibido, rotuloCargo, fotoSrc, progresso } from "./utils.js";

const lista = document.getElementById("lista");
const busca = document.getElementById("busca");
let integrantes = [];

function desenhar() {
  const termo = busca.value.trim().toLowerCase();
  const visiveis = integrantes.filter((u) => nomeExibido(u).toLowerCase().includes(termo));

  if (!visiveis.length) {
    lista.className = "";
    lista.innerHTML = `<p class="vazio">${integrantes.length ? "Ninguém encontrado com esse nome." : "Nenhum integrante aprovado ainda."}</p>`;
    return;
  }

  lista.className = "grade g4";
  lista.innerHTML = visiveis.map((u) => {
    const { f, t, pct } = progresso(u);
    return `<a class="membro" href="perfil.html?uid=${encodeURIComponent(u.uid)}">
      <img src="${esc(fotoSrc(u, 200))}" alt="Foto de ${esc(nomeExibido(u))}" loading="lazy">
      <h3>${esc(nomeExibido(u))}</h3>
      ${u.cargo !== "integrante" ? `<span class="selo ${esc(u.cargo)}">${rotuloCargo(u.cargo)}</span><br>` : ""}
      <small>${f} de ${t} especialidades</small>
      <div class="progresso"><div class="progresso-barra" style="width:${pct}%"></div></div>
    </a>`;
  }).join("");
}

busca.addEventListener("input", desenhar);

const sessao = await iniciarPagina("integrantes", "membro");
if (sessao) {
  try {
    const snap = await getDocs(collection(db, "usuarios"));
    integrantes = snap.docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .filter((u) => u.status === "aprovado")
      .sort((a, b) => nomeExibido(a).localeCompare(nomeExibido(b), "pt-BR"));
    desenhar();
  } catch (erro) {
    console.error(erro);
    lista.innerHTML = `<p class="vazio">Não foi possível carregar os integrantes.</p>`;
  }
}
