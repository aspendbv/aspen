import {
  collection, getDocs, query, orderBy
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db } from "./firebase.js";
import { CLOUDINARY } from "./config.js";

export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export const nomeExibido = (d) => d.nome || (d.email ? d.email.split("@")[0] : "Integrante");

export const rotuloCargo = (c) => ({ lider: "Líder", diretoria: "Diretoria" }[c] || "Integrante");

// Cloudinary: pede a imagem já recortada e leve
function fotoThumb(url, tam) {
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    return url.replace("/upload/", `/upload/c_fill,g_auto,w_${tam},h_${tam},q_auto,f_auto/`);
  }
  return url;
}

// Foto do integrante, ou um círculo azul com a inicial do nome
export function fotoSrc(d, tam = 300) {
  if (d.fotoURL) return fotoThumb(d.fotoURL, tam);
  const ini = (nomeExibido(d)[0] || "?").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#13315C"/><text x="50%" y="54%" font-family="Arial" font-size="110" font-weight="700" fill="#F5A31A" text-anchor="middle" dominant-baseline="middle">${esc(ini)}</text></svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

export function progresso(d) {
  const f = (d.feitas || []).length;
  const t = f + (d.faltam || []).length;
  return { f, t, pct: t ? Math.round((f / t) * 100) : 0 };
}

// ----- Datas e eventos -----
export function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function listarEventos() {
  const snap = await getDocs(query(collection(db, "eventos"), orderBy("data")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function eventoHTML(ev) {
  const [a, m, d] = ev.data.split("-").map(Number);
  const dt = new Date(a, m - 1, d);
  const mes = dt.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toUpperCase();
  const longa = dt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const meta = [longa, ev.hora ? "às " + ev.hora.replace(":", "h") : "", ev.local]
    .filter(Boolean).map(esc).join(" · ");

  return `<article class="evento">
    <div class="data-bloco"><b>${d}</b><span>${mes}</span></div>
    <div><h3>${esc(ev.titulo)}</h3><p class="meta">${meta}</p>
    ${ev.descricao ? `<p>${esc(ev.descricao)}</p>` : ""}</div></article>`;
}

// ----- Foto de perfil (Cloudinary) -----
// Recorta em quadrado e reduz antes de enviar (upload mais rápido no celular)
export function prepararFoto(arquivo, lado = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = lado;
      const menor = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(
        img, (img.width - menor) / 2, (img.height - menor) / 2, menor, menor, 0, 0, lado, lado
      );
      URL.revokeObjectURL(img.src);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("falha"))), "image/jpeg", 0.85);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(arquivo);
  });
}

export async function enviarFoto(blob) {
  if (!CLOUDINARY.cloudName || CLOUDINARY.cloudName.startsWith("COLE")) {
    throw new Error("cloudinary-nao-configurado");
  }
  const dados = new FormData();
  dados.append("file", blob);
  dados.append("upload_preset", CLOUDINARY.uploadPreset);

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`, {
    method: "POST", body: dados
  });
  if (!resp.ok) throw new Error("cloudinary-erro");
  return (await resp.json()).secure_url;
}
