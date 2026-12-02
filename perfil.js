import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { iniciarPagina } from "./layout.js";
import { esc, nomeExibido, rotuloCargo, fotoSrc, progresso, prepararFoto, enviarFoto } from "./utils.js";

const $ = (id) => document.getElementById(id);

// Campo de etiquetas (especialidades)
function criarTags(caixaId, inputId, botaoId, classe = "") {
  const caixa = $(caixaId), input = $(inputId);
  let itens = [];
  const desenhar = () => {
    caixa.innerHTML = itens.map((t, i) =>
      `<span class="tag ${classe}">${esc(t)}<button type="button" data-i="${i}" aria-label="Remover ${esc(t)}">×</button></span>`
    ).join("");
  };
  const adicionar = () => {
    const v = input.value.trim();
    if (v && !itens.some((t) => t.toLowerCase() === v.toLowerCase())) itens.push(v);
    input.value = "";
    desenhar();
  };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } });
  $(botaoId).addEventListener("click", adicionar);
  caixa.addEventListener("click", (e) => {
    if (e.target.dataset.i !== undefined) { itens.splice(+e.target.dataset.i, 1); desenhar(); }
  });
  return { get: () => { adicionar(); return [...itens]; }, set: (l) => { itens = [...(l || [])]; desenhar(); } };
}
const tagsFeitas = criarTags("feitasTags", "feitasIn", "feitasAdd");
const tagsFaltam = criarTags("faltamTags", "faltamIn", "faltamAdd", "falta");

let sessao, uid, perfil, podeEditar, novaFoto = null, fotoAtual = "";

function lista(itens, feita) {
  return itens.length
    ? `<ul class="espec">${itens.map((e) => `<li class="${feita ? "feita" : ""}">${esc(e)}</li>`).join("")}</ul>`
    : `<p style="color:var(--suave);margin:0">Nenhuma por aqui ainda.</p>`;
}

function desenharVista() {
  const { f, t, pct } = progresso(perfil);
  const proprio = uid === sessao.uid;
  const verEmail = proprio || sessao.cargo === "lider";

  $("titulo").textContent = proprio ? "Meu perfil" : nomeExibido(perfil);
  $("voltar").hidden = proprio;

  $("vista").innerHTML = `
    ${proprio && !perfil.nome ? `<p class="aviso">Complete seu perfil clicando em “Editar perfil”.</p>` : ""}
    <div class="cartao ouro">
      <div class="perfil-topo">
        <img class="foto-perfil" src="${esc(fotoSrc(perfil, 400))}" alt="Foto de ${esc(nomeExibido(perfil))}">
        <div>
          <h2>${esc(nomeExibido(perfil))}</h2>
          <span class="selo ${esc(perfil.cargo)}">${rotuloCargo(perfil.cargo)}</span>
          ${verEmail ? `<p style="margin:8px 0 0;color:var(--suave)">${esc(perfil.email)}</p>` : ""}
          ${podeEditar ? `<button type="button" id="botaoEditar" class="btn btn-claro btn-peq" style="margin-top:14px">Editar perfil</button>` : ""}
        </div>
      </div>
    </div>

    <div class="cartao"><h3>Sobre</h3>
      <p>${esc(perfil.descricao) || "Ainda sem descrição."}</p></div>

    <div class="cartao">
      <h3>Progresso</h3>
      <div class="progresso-info"><span>${f} de ${t} especialidades</span><span>${pct}%</span></div>
      <div class="progresso" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <div class="progresso-barra" style="width:${pct}%"></div></div>
    </div>

    <div class="grade g2">
      <div class="cartao"><h3>Especialidades feitas</h3>${lista(perfil.feitas || [], true)}</div>
      <div class="cartao"><h3>Especialidades que faltam</h3>${lista(perfil.faltam || [], false)}</div>
    </div>`;

  $("botaoEditar")?.addEventListener("click", abrirEdicao);
}

function abrirEdicao() {
  novaFoto = null;
  fotoAtual = perfil.fotoURL || "";
  $("fotoPrevia").src = fotoSrc(perfil, 300);
  $("nomeEd").value = perfil.nome || "";
  $("sobreEd").value = perfil.descricao || "";
  tagsFeitas.set(perfil.feitas);
  tagsFaltam.set(perfil.faltam);
  $("msgPerfil").textContent = "";
  $("vista").hidden = true;
  $("formPerfil").hidden = false;
  $("formPerfil").scrollIntoView({ behavior: "smooth" });
}

function fecharEdicao() {
  $("formPerfil").hidden = true;
  $("vista").hidden = false;
}

function msg(texto, tipo = "") {
  $("msgPerfil").textContent = texto;
  $("msgPerfil").className = "msg " + tipo;
}

$("botaoFoto").addEventListener("click", () => $("arquivoFoto").click());
$("arquivoFoto").addEventListener("change", async () => {
  const arq = $("arquivoFoto").files[0];
  if (!arq) return;
  if (!arq.type.startsWith("image/")) return msg("Escolha um arquivo de imagem.", "erro");
  try {
    novaFoto = await prepararFoto(arq);
    $("fotoPrevia").src = URL.createObjectURL(novaFoto);
    msg("");
  } catch {
    msg("Não foi possível usar essa imagem.", "erro");
  }
});

$("botaoCancelar").addEventListener("click", fecharEdicao);

$("formPerfil").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("botaoSalvar").disabled = true;
  msg("Salvando...");

  try {
    const feitas = tagsFeitas.get();
    // Quem já foi feita sai da lista de "faltam"
    const faltam = tagsFaltam.get().filter((f) => !feitas.some((x) => x.toLowerCase() === f.toLowerCase()));

    const dados = {
      nome: $("nomeEd").value.trim(),
      descricao: $("sobreEd").value.trim(),
      fotoURL: novaFoto ? await enviarFoto(novaFoto) : fotoAtual,
      feitas, faltam
    };

    await updateDoc(doc(db, "usuarios", uid), dados);
    Object.assign(perfil, dados);
    if (uid === sessao.uid) Object.assign(sessao, dados);
    desenharVista();
    fecharEdicao();
  } catch (erro) {
    console.error(erro);
    msg(
      erro.message === "cloudinary-nao-configurado"
        ? "O envio de fotos ainda não foi configurado (config.js)."
        : erro.message === "cloudinary-erro"
          ? "Não foi possível enviar a foto. Tente outra imagem."
          : "Não foi possível salvar. Verifique as permissões.",
      "erro"
    );
  } finally {
    $("botaoSalvar").disabled = false;
  }
});

sessao = await iniciarPagina("perfil", "membro");
if (sessao) {
  uid = new URLSearchParams(location.search).get("uid") || sessao.uid;
  try {
    const snap = await getDoc(doc(db, "usuarios", uid));
    perfil = snap.exists() ? snap.data() : null;
  } catch (erro) {
    console.error(erro);
    perfil = null;
  }

  if (!perfil || (perfil.status !== "aprovado" && sessao.cargo !== "lider")) {
    $("vista").innerHTML = `<p class="vazio">Perfil não encontrado.</p>`;
  } else {
    podeEditar = uid === sessao.uid || sessao.cargo === "lider";
    desenharVista();
  }
}
