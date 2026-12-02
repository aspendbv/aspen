import {
  collection, getDocs, doc, updateDoc, addDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { iniciarPagina } from "./layout.js";
import { esc, nomeExibido, listarEventos, eventoHTML } from "./utils.js";

const $ = (id) => document.getElementById(id);
let usuarios = [], eventos = [], editandoEvento = null, eu = null;

const ROTULO_STATUS = { aprovado: "Aprovado", recusado: "Recusado", suspenso: "Suspenso" };

// ---------- Abas ----------
document.querySelectorAll(".aba").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".aba").forEach((x) => x.classList.toggle("ativa", x === b));
  ["pendentes", "membros", "agenda"].forEach((n) => { $("aba-" + n).hidden = n !== b.dataset.aba; });
}));

// ---------- Usuários ----------
async function carregarUsuarios() {
  try {
    const snap = await getDocs(collection(db, "usuarios"));
    usuarios = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    desenharPendentes();
    desenharMembros();
  } catch (erro) {
    console.error(erro);
    $("listaPend").innerHTML = `<p class="vazio">Não foi possível carregar os cadastros.</p>`;
  }
}

function desenharPendentes() {
  const p = usuarios.filter((u) => u.status === "pendente");
  $("contador").textContent = p.length;
  $("contador").hidden = !p.length;
  $("listaPend").innerHTML = p.length ? p.map((u) => `
    <div class="linha-item">
      <div><strong>${esc(nomeExibido(u))}</strong><br><small>${esc(u.email)}</small></div>
      <div class="acoes">
        <button class="btn btn-sucesso btn-peq" data-acao="status" data-status="aprovado" data-uid="${esc(u.uid)}">Aprovar</button>
        <button class="btn btn-perigo btn-peq" data-acao="status" data-status="recusado" data-uid="${esc(u.uid)}" data-confirmar="Recusar o cadastro de ${esc(nomeExibido(u))}?">Recusar</button>
      </div>
    </div>`).join("") : `<p class="vazio">Nenhum cadastro aguardando aprovação.</p>`;
}

function desenharMembros() {
  const lista = usuarios.filter((u) => u.status !== "pendente")
    .sort((a, b) => nomeExibido(a).localeCompare(nomeExibido(b), "pt-BR"));

  $("listaMembros").innerHTML = lista.length ? lista.map((u) => {
    const souEu = u.uid === eu.uid;
    const opcao = (v, t) => `<option value="${v}" ${u.cargo === v ? "selected" : ""}>${t}</option>`;
    const botao = souEu ? "" : u.status === "aprovado"
      ? `<button class="btn btn-perigo btn-peq" data-acao="status" data-status="suspenso" data-uid="${esc(u.uid)}" data-confirmar="Suspender o acesso de ${esc(nomeExibido(u))}?">Suspender</button>`
      : `<button class="btn btn-sucesso btn-peq" data-acao="status" data-status="aprovado" data-uid="${esc(u.uid)}">${u.status === "recusado" ? "Aprovar" : "Reativar"}</button>`;

    return `<div class="linha-item">
      <div>
        <strong>${esc(nomeExibido(u))}</strong>
        <span class="selo ${esc(u.status)}">${ROTULO_STATUS[u.status] || esc(u.status)}</span><br>
        <small>${esc(u.email)}</small>
      </div>
      <div class="acoes">
        <select class="peq" data-acao="cargo" data-uid="${esc(u.uid)}" aria-label="Cargo de ${esc(nomeExibido(u))}" ${souEu ? "disabled" : ""}>
          ${opcao("integrante", "Integrante")}${opcao("diretoria", "Diretoria")}${opcao("lider", "Líder")}
        </select>
        <a class="btn btn-claro btn-peq" href="perfil.html?uid=${encodeURIComponent(u.uid)}">Ver / editar</a>
        ${botao}
      </div>
    </div>`;
  }).join("") : `<p class="vazio">Nenhum integrante ainda.</p>`;
}

async function atualizarUsuario(uid, dados) {
  try {
    await updateDoc(doc(db, "usuarios", uid), dados);
    await carregarUsuarios();
  } catch (erro) {
    console.error(erro);
    alert("Não foi possível concluir. Verifique as permissões do Firestore.");
  }
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-acao='status']");
  if (!b) return;
  if (b.dataset.confirmar && !confirm(b.dataset.confirmar)) return;
  atualizarUsuario(b.dataset.uid, { status: b.dataset.status });
});

document.addEventListener("change", (e) => {
  const s = e.target.closest("[data-acao='cargo']");
  if (s) atualizarUsuario(s.dataset.uid, { cargo: s.value });
});

// ---------- Agenda ----------
async function carregarAgenda() {
  try {
    eventos = await listarEventos();
    $("listaEventos").innerHTML = eventos.length ? [...eventos].reverse().map((ev) => `
      <div>
        ${eventoHTML(ev)}
        <div class="acoes" style="margin-top:8px">
          <button class="btn btn-claro btn-peq" data-evento="editar" data-id="${esc(ev.id)}">Editar</button>
          <button class="btn btn-perigo btn-peq" data-evento="excluir" data-id="${esc(ev.id)}">Excluir</button>
        </div>
      </div>`).join("") : `<p class="vazio">Nenhum evento cadastrado.</p>`;
  } catch (erro) {
    console.error(erro);
    $("listaEventos").innerHTML = `<p class="vazio">Não foi possível carregar a agenda.</p>`;
  }
}

function limparFormEvento() {
  editandoEvento = null;
  $("formEvento").reset();
  $("tituloEvento").textContent = "Novo evento";
  $("cancelarEvento").hidden = true;
}

function msgEvento(t, tipo = "") { $("msgEvento").textContent = t; $("msgEvento").className = "msg " + tipo; }

$("cancelarEvento").addEventListener("click", () => { limparFormEvento(); msgEvento(""); });

$("formEvento").addEventListener("submit", async (e) => {
  e.preventDefault();
  const dados = {
    titulo: $("evTitulo").value.trim(),
    data: $("evData").value,
    hora: $("evHora").value,
    local: $("evLocal").value.trim(),
    descricao: $("evDesc").value.trim()
  };
  $("botaoEvento").disabled = true;
  try {
    if (editandoEvento) await updateDoc(doc(db, "eventos", editandoEvento), dados);
    else await addDoc(collection(db, "eventos"), dados);
    limparFormEvento();
    msgEvento("Evento salvo!", "sucesso");
    await carregarAgenda();
  } catch (erro) {
    console.error(erro);
    msgEvento("Não foi possível salvar. Verifique as permissões.", "erro");
  } finally {
    $("botaoEvento").disabled = false;
  }
});

$("listaEventos").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-evento]");
  if (!b) return;
  const ev = eventos.find((x) => x.id === b.dataset.id);
  if (!ev) return;

  if (b.dataset.evento === "editar") {
    editandoEvento = ev.id;
    $("evTitulo").value = ev.titulo || "";
    $("evData").value = ev.data || "";
    $("evHora").value = ev.hora || "";
    $("evLocal").value = ev.local || "";
    $("evDesc").value = ev.descricao || "";
    $("tituloEvento").textContent = "Editar evento";
    $("cancelarEvento").hidden = false;
    $("formEvento").scrollIntoView({ behavior: "smooth" });
  } else if (confirm(`Excluir o evento “${ev.titulo}”?`)) {
    try {
      await deleteDoc(doc(db, "eventos", ev.id));
      await carregarAgenda();
    } catch (erro) {
      console.error(erro);
      alert("Não foi possível excluir.");
    }
  }
});

// ---------- Início ----------
eu = await iniciarPagina("lideranca", "lider");
if (eu) {
  carregarUsuarios();
  carregarAgenda();
}
