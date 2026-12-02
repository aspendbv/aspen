import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { iniciarPagina } from "./layout.js";

const $ = (id) => document.getElementById(id);
let cadastro = false;

const sessao = await iniciarPagina("entrar");
if (sessao) location.replace("perfil.html");

function mensagem(texto, tipo = "") {
  $("mensagem").textContent = texto;
  $("mensagem").className = "msg " + tipo;
}

function definirModo(novo) {
  cadastro = novo;
  $("abaEntrar").classList.toggle("ativa", !novo);
  $("abaCadastro").classList.toggle("ativa", novo);
  $("campoNome").hidden = !novo;
  $("nome").required = novo;
  $("botaoEnviar").textContent = novo ? "Cadastrar" : "Entrar";
  $("senha").autocomplete = novo ? "new-password" : "current-password";
  mensagem("");
}
$("abaEntrar").addEventListener("click", () => definirModo(false));
$("abaCadastro").addEventListener("click", () => definirModo(true));

function erroAmigavel(erro) {
  switch (erro.code) {
    case "auth/email-already-in-use": return "Este e-mail já possui uma conta.";
    case "auth/invalid-email": return "Digite um e-mail válido.";
    case "auth/weak-password": return "Senha fraca. Use pelo menos 6 caracteres.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password": return "E-mail ou senha incorretos.";
    case "auth/too-many-requests": return "Muitas tentativas. Aguarde um pouco e tente de novo.";
    default: return "Não foi possível concluir. Confira sua conexão e tente novamente.";
  }
}

$("formAuth").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("email").value.trim();
  const senha = $("senha").value;
  const nome = $("nome").value.trim();

  if (cadastro && !nome) return mensagem("Digite seu nome.", "erro");

  $("botaoEnviar").disabled = true;
  mensagem("Aguarde...");

  try {
    if (cadastro) {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        email, nome,
        status: "pendente",
        cargo: "integrante",
        fotoURL: "", descricao: "", feitas: [], faltam: [],
        criadoEm: serverTimestamp()
      });
      await signOut(auth);
      $("formAuth").reset();
      mensagem("Cadastro enviado! Aguarde a aprovação da liderança para entrar.", "sucesso");
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, senha);
      const snap = await getDoc(doc(db, "usuarios", cred.user.uid));
      const status = snap.exists() ? snap.data().status : "pendente";

      if (status === "aprovado") {
        location.href = "perfil.html";
        return;
      }
      await signOut(auth);
      mensagem(
        status === "pendente"
          ? "Seu cadastro ainda aguarda aprovação da liderança."
          : "Seu acesso não está liberado. Fale com a liderança do clube.",
        "erro"
      );
    }
  } catch (erro) {
    console.error(erro);
    mensagem(erroAmigavel(erro), "erro");
  } finally {
    $("botaoEnviar").disabled = false;
  }
});

$("botaoRecuperar").addEventListener("click", async () => {
  const email = $("email").value.trim();
  if (!email) { mensagem("Digite seu e-mail para recuperar a senha.", "erro"); return $("email").focus(); }
  try {
    await sendPasswordResetEmail(auth, email);
    mensagem("Se o e-mail estiver cadastrado, você receberá as instruções.", "sucesso");
  } catch (erro) {
    console.error(erro);
    mensagem("Não foi possível enviar. Confira o e-mail.", "erro");
  }
});
