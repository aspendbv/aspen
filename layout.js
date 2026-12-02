import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { esc, nomeExibido } from "./utils.js";
import { INSTAGRAM_URL } from "./config.js";

const PAGINAS = [
  ["index.html", "Início", "inicio"],
  ["historia.html", "História", "historia"],
  ["desbravadores.html", "Desbravadores", "desbravadores"],
  ["atividades.html", "Atividades", "atividades"]
];

// Devolve o perfil do membro aprovado, ou null (visitante, pendente ou recusado)
function esperarSessao() {
  return new Promise((resolve) => {
    let cancelar = null;
    cancelar = onAuthStateChanged(auth, async (usuario) => {
      if (cancelar) cancelar();
      if (!usuario) return resolve(null);
      try {
        const snap = await getDoc(doc(db, "usuarios", usuario.uid));
        const d = snap.exists() ? snap.data() : null;
        resolve(d && d.status === "aprovado" ? { uid: usuario.uid, email: usuario.email, ...d } : null);
      } catch (erro) {
        console.error("Erro ao ler perfil:", erro);
        resolve(null);
      }
    });
  });
}

function montarCabecalho(ativa, sessao) {
  const link = (href, texto, chave) =>
    `<a href="${href}" class="${chave === ativa ? "ativo" : ""}">${texto}</a>`;

  const barraMembro = sessao ? `
    <div class="barra-membro"><div class="container">
      <span>Olá, ${esc(nomeExibido(sessao))}</span>
      ${link("perfil.html", "Meu perfil", "perfil")}
      ${link("integrantes.html", "Integrantes", "integrantes")}
      ${sessao.cargo === "lider" ? link("lideranca.html", "Liderança", "lideranca") : ""}
      <button type="button" id="btnSair">Sair</button>
    </div></div>` : "";

  document.getElementById("cabecalho").innerHTML = `
    <div class="container cabecalho-in">
      <a class="marca" href="index.html">
        <img src="Aspen.png" alt="Logo do Clube Aspen">
        <span><strong>Aspen</strong><small>Desbravadores</small></span>
      </a>
      <button type="button" class="menu-toggle" id="menuToggle" aria-label="Abrir menu" aria-expanded="false">☰</button>
      <nav class="nav" id="nav" aria-label="Menu principal">
        ${PAGINAS.map(([h, t, c]) => link(h, t, c)).join("")}
        ${sessao ? "" : `<a class="btn btn-ouro btn-peq" href="entrar.html">Entrar</a>`}
      </nav>
    </div>${barraMembro}`;

  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("nav");
  toggle.addEventListener("click", () => {
    const aberto = nav.classList.toggle("aberto");
    toggle.setAttribute("aria-expanded", aberto);
  });

  document.getElementById("btnSair")?.addEventListener("click", async () => {
    await signOut(auth);
    location.href = "index.html";
  });
}

function montarRodape() {
  const el = document.getElementById("rodape");
  if (!el) return;
  el.innerHTML = `
    <div class="container rodape-in">
      <div>
        <strong style="color:#fff">Clube de Desbravadores Aspen</strong><br>
        Caxias do Sul – RS · IASD São Víctor Cohab<br>
        3ª Região – Serra · Associação Central do Rio Grande do Sul
      </div>
      <div>
        <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener">Instagram @clubeaspen</a><br>
        © ${new Date().getFullYear()} Clube Aspen
      </div>
    </div>`;
}

// exigir: null (página pública), "membro" ou "lider"
export async function iniciarPagina(ativa, exigir = null) {
  const sessao = await esperarSessao();
  montarCabecalho(ativa, sessao);
  montarRodape();

  if (exigir === "membro" && !sessao) { location.replace("entrar.html"); return null; }
  if (exigir === "lider" && (!sessao || sessao.cargo !== "lider")) {
    location.replace(sessao ? "perfil.html" : "entrar.html");
    return null;
  }

  document.getElementById("conteudo")?.removeAttribute("hidden");
  return sessao;
}
