const $ = (s) => document.querySelector(s);
const SUF = 'chan|kun|san|sama|senpai|sempai|sensei|dono|tan|chin';

const RX = (() => {
  try {
    return new RegExp(
      "(?<![\\p{L}\\p{N}])(?:(?:(el|la|al|del)[ \\t]+)?(trainer|entrenador|entrenadora|maestro|maestra)(?!\\s+\\p{Lu}\\p{Ll})|(t[ \\t]*\\/[ \\t]*n))(?:[-‐‑–](" +
        SUF +
        "))?(?![\\p{L}\\p{N}])",
      "giu"
    );
  } catch (e) {
    return new RegExp(
      "\\b(?:(?:(el|la|al|del)\\s+)?(trainer|entrenador|entrenadora|maestro|maestra)(?!\\s+[A-Z][a-z])|(t\\s*\\/\\s*n))(?:-(" +
        SUF +
        "))?\\b",
      "gi"
    );
  }
})();

const root = document.documentElement;
const rd = (k) => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
const wr = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
};

let names = [];
let cur = rd("tn_cur") || "";
let tok = 0;

try {
  names = JSON.parse(rd("tn_names") || "[]").filter((x) => typeof x === "string");
} catch (e) {}
if (!names.includes(cur)) cur = "";

const S = { items: [], i: 0, render: null, epub: false };

/* ---------- nombres ---------- */
function persist() {
  wr("tn_names", JSON.stringify(names));
  wr("tn_cur", cur);
}

function chips() {
  const box = $("#chips");
  box.replaceChildren();
  if (!names.length) {
    const s = document.createElement("span");
    s.className = "lbl";
    s.textContent = "escribe uno y pulsa Añadir";
    box.append(s);
  }
  names.forEach((n) => {
    const c = document.createElement("span");
    c.className = "chip" + (n === cur ? " on" : "");

    const b = document.createElement("button");
    b.textContent = n;
    b.title = n === cur ? "Volver a mostrar t/n" : "Usar este nombre";
    b.onclick = () => {
      cur = n === cur ? "" : n;
      persist();
      chips();
      apply();
    };

    const x = document.createElement("button");
    x.className = "x";
    x.textContent = "×";
    x.title = "Quitar de la lista";
    x.setAttribute("aria-label", "Quitar " + n);
    x.onclick = () => {
      names = names.filter((m) => m !== n);
      if (cur === n) cur = "";
      persist();
      chips();
      apply();
    };

    c.append(b, x);
    box.append(c);
  });
}

function addName() {
  const i = $("#nameIn");
  const v = i.value.trim().slice(0, 40);
  if (!v) return;
  if (!names.includes(v)) names.push(v);
  cur = v;
  i.value = "";
  persist();
  chips();
  apply();
}

function apply() {
  document.querySelectorAll(".tn").forEach((s) => {
    s.textContent = outStr(s.dataset);
  });
  if (!S.items.length) {
    $("#stat").textContent = "";
    return;
  }
  const n = $("#page").querySelectorAll(".tn").length;
  $("#stat").textContent =
    (n ? n + (n === 1 ? " reemplazo" : " reemplazos") + " en esta sección." : "No hay t/n en esta sección.") +
    (cur ? "" : " Elige un nombre para reemplazarlo.");
}

/* ---------- reemplazo de t/n en el texto ---------- */
const LW = /(\p{L}[\p{L}\p{N}'’]*)[\s,;:"“«(\-–—]*$/u;
const NW = /^[\s,;:"“«(\-–—]*(?:([?!.…»”)\]])|(\p{L}[\p{L}\p{N}'’]*))/u;
const caps = (w) => {
  const l = w.replace(/[^\p{L}]/gu, "");
  return l.length > 1 && l === l.toUpperCase() && l !== l.toLowerCase();
};

function upper(b, a) {
  const pm = b.match(LW);
  const nm = a.match(NW);
  const P = pm ? (caps(pm[1]) ? "c" : "l") : "n";
  const N = nm ? (nm[1] ? "e" : caps(nm[2]) ? "c" : "l") : "e";
  return (P === "c" && N !== "l") || (P === "n" && N === "c");
}

function info(m, b, a) {
  let p = "";
  if (m[1]) {
    const l = m[1].toLowerCase();
    p = l === "al" ? "a " : l === "del" ? "de " : "";
    if (p && m[1][0] !== l[0]) p = p[0].toUpperCase() + p.slice(1);
  }
  return {
    o: m[0],
    p,
    x: m[4] ? m[4].toLowerCase() : "",
    u: upper(b, a) ? "1" : "",
  };
}

function outStr(d) {
  if (!cur) return d.o;
  const t = (d.p || "") + cur + (d.x ? "-" + d.x : "");
  return d.u ? t.toUpperCase() : t;
}

const blk = (n) =>
  n.parentNode &&
  n.parentNode.closest &&
  n.parentNode.closest("p,div,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,dd,dt");

function near(list, k, dir) {
  let s = "";
  const b = blk(list[k]);
  for (let j = k + dir; j >= 0 && j < list.length && blk(list[j]) === b && s.length < 80; j += dir) {
    s = dir < 0 ? list[j].data + s : s + list[j].data;
  }
  return s;
}

function plainStr(t) {
  let s = "", last = 0, m;
  RX.lastIndex = 0;
  while ((m = RX.exec(t))) {
    s +=
      t.slice(last, m.index) +
      outStr(info(m, t.slice(Math.max(0, m.index - 80), m.index), t.slice(RX.lastIndex, RX.lastIndex + 80)));
    last = m.index + m[0].length;
  }
  return s + t.slice(last);
}

function wrapText(rootNode, plain) {
  const w = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
  const list = [];
  while (w.nextNode()) list.push(w.currentNode);

  list.forEach((n, k) => {
    if (/^(script|style)$/i.test(n.parentNode.nodeName)) return;
    const t = n.data;
    RX.lastIndex = 0;
    if (!RX.test(t)) return;
    RX.lastIndex = 0;

    const f = document.createDocumentFragment();
    let last = 0, m, s2 = "";

    while ((m = RX.exec(t))) {
      let b = t.slice(Math.max(0, m.index - 80), m.index);
      let a = t.slice(RX.lastIndex, RX.lastIndex + 80);
      if (!/\p{L}/u.test(b)) b = near(list, k, -1) + b;
      if (!/\p{L}/u.test(a)) a = a + near(list, k, 1);

      const d = info(m, b, a);
      if (plain) {
        s2 += t.slice(last, m.index) + outStr(d);
      } else {
        if (m.index > last) f.append(t.slice(last, m.index));
        const s = document.createElement("span");
        s.className = "tn";
        Object.assign(s.dataset, d);
        s.textContent = outStr(d);
        f.append(s);
      }
      last = m.index + m[0].length;
    }

    if (plain) n.data = s2 + t.slice(last);
    else {
      f.append(t.slice(last));
      n.replaceWith(f);
    }
  });
}

/* ---------- EPUB ---------- */
const MIME = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  webp: "image/webp",
};
const dec = (s) => {
  try {
    return decodeURIComponent(s);
  } catch (e) {
    return s;
  }
};

function resolve(base, href) {
  const dir = base.includes("/") ? base.slice(0, base.lastIndexOf("/") + 1) : "";
  const out = [];
  for (const p of dec(dir + href.split("#")[0].split("?")[0]).split("/")) {
    if (p === "..") out.pop();
    else if (p && p !== ".") out.push(p);
  }
  return out.join("/");
}

async function openEpub(buf) {
  const zip = await JSZip.loadAsync(buf);
  const text = async (p) => {
    const f = zip.file(p);
    if (!f) throw new Error("falta " + p);
    return f.async("string");
  };
  const xml = (s, t) => new DOMParser().parseFromString(s, t || "application/xml");

  const opfPath = xml(await text("META-INF/container.xml")).querySelector("rootfile").getAttribute("full-path");
  const opf = xml(await text(opfPath));

  const items = {}, mime = {};
  opf.querySelectorAll("manifest > item").forEach((e) => {
    const path = resolve(opfPath, e.getAttribute("href"));
    items[e.getAttribute("id")] = {
      path,
      type: e.getAttribute("media-type") || "",
      props: e.getAttribute("properties") || "",
    };
    mime[path] = e.getAttribute("media-type");
  });

  const labels = {};
  try {
    const all = Object.values(items);
    const nav = all.find((i) => i.props.includes("nav"));
    const ncx = all.find((i) => i.type === "application/x-dtbncx+xml");
    if (nav) {
      xml(await text(nav.path), "text/html")
        .querySelectorAll("nav a[href]")
        .forEach((a) => {
          const p = resolve(nav.path, a.getAttribute("href"));
          if (!labels[p]) labels[p] = a.textContent.trim().replace(/\s+/g, " ");
        });
    } else if (ncx) {
      xml(await text(ncx.path))
        .querySelectorAll("navPoint")
        .forEach((n) => {
          const c = n.querySelector("content");
          const t = n.querySelector("navLabel text");
          if (c && t) {
            const p = resolve(ncx.path, c.getAttribute("src"));
            if (!labels[p]) labels[p] = t.textContent.trim();
          }
        });
    }
  } catch (e) {}

  const spine = [...opf.querySelectorAll("spine > itemref")]
    .map((r) => items[r.getAttribute("idref")])
    .filter((i) => i && /html/.test(i.type));

  if (!spine.length) throw new Error("el EPUB no tiene contenido legible");

  S.items = spine.map((s, k) => ({
    path: s.path,
    label: labels[s.path] || "Sección " + (k + 1),
  }));
  S.epub = true;

  S.render = async (i) => {
    const s = S.items[i];
    const html = await text(s.path);
    let d = xml(html, "application/xhtml+xml");
    if (d.querySelector("parsererror")) d = xml(html, "text/html");

    const body = d.body || d.documentElement;
    const box = document.createElement("div");
    [...body.childNodes].forEach((n) => box.append(document.importNode(n, true)));

    box.querySelectorAll("script,style,link,iframe,object,embed,form,audio,video").forEach((e) => e.remove());
    box.querySelectorAll("*").forEach((e) =>
      [...e.attributes].forEach((a) => {
        if (/^on/i.test(a.name) || a.name === "style" || a.name === "class") e.removeAttribute(a.name);
      })
    );

    await Promise.all(
      [...box.querySelectorAll("img,image")].map(async (el) => {
        const at = el.tagName.toLowerCase() === "img" ? "src" : el.hasAttribute("href") ? "href" : "xlink:href";
        const v = el.getAttribute(at);
        if (!v || /^data:/.test(v)) return;
        const p = resolve(s.path, v);
        const f = zip.file(p);
        if (!f) {
          el.remove();
          return;
        }
        el.setAttribute(
          at,
          "data:" + (mime[p] || MIME[p.split(".").pop().toLowerCase()] || "image/jpeg") + ";base64," + (await f.async("base64"))
        );
      })
    );

    wrapText(box);
    return box;
  };

  S.build = async (prog) => {
    const out = new JSZip();
    const all = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
    const set = new Set(S.items.map((s) => s.path));
    let k = 0;

    for (const n of all) {
      let data;
      if (set.has(n)) {
        const html = await text(n);
        const d = xml(html, "application/xhtml+xml");
        if (d.querySelector("parsererror")) data = html;
        else {
          wrapText(d.documentElement, true);
          data = new XMLSerializer().serializeToString(d);
        }
      } else {
        data = await zip.file(n).async("uint8array");
      }
      out.file(n, data, { compression: n === "mimetype" ? "STORE" : "DEFLATE", createFolders: false });
      prog(Math.round((++k / all.length) * 100));
    }

    return out.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  };

  const t = opf.getElementsByTagNameNS("*", "title")[0];
  return t ? t.textContent.trim() : "";
}

/* ---------- PDF ---------- */
async function openPdf(buf) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
  S.items = Array.from({ length: pdf.numPages }, (_, i) => ({ label: "Página " + (i + 1) }));
  S.epub = false;

  const cache = {};
  S.paras = async (i) => {
    if (cache[i]) return cache[i];
    const tc = await (await pdf.getPage(i + 1)).getTextContent();
    const lines = [];
    let c = null;

    for (const it of tc.items) {
      if (!("str" in it)) continue;
      const x = it.transform[4], y = it.transform[5];
      const h = Math.abs(it.height) || Math.abs(it.transform[3]) || 10;
      if (!c || Math.abs(y - c.y) > h * 0.6) {
        c = { y, t: "", end: null };
        lines.push(c);
      } else if (c.end !== null && x - c.end > h * 0.25 && !/\s$/.test(c.t) && !/^\s/.test(it.str)) {
        c.t += " ";
      }
      c.t += it.str;
      c.end = x + (it.width || 0);
    }

    const L = lines.map((l) => ({ y: l.y, t: l.t.replace(/\s+/g, " ").trim() })).filter((l) => l.t);
    const gaps = [];
    for (let k = 1; k < L.length; k++) {
      const g = L[k - 1].y - L[k].y;
      if (g > 0) gaps.push(g);
    }
    gaps.sort((a, b) => a - b);
    const med = gaps.length ? gaps[gaps.length >> 1] : 0;

    const paras = [];
    L.forEach((l, k) => {
      const g = k ? L[k - 1].y - l.y : 0;
      const p = paras.length - 1;
      if (p < 0 || g <= 0 || (med && g > med * 1.45)) paras.push(l.t);
      else if (/\w-$/.test(paras[p]) && /^[a-zà-ÿ]/.test(l.t)) paras[p] = paras[p].slice(0, -1) + l.t;
      else paras[p] += " " + l.t;
    });

    return (cache[i] = paras);
  };

  S.render = async (i) => {
    const paras = await S.paras(i);
    const box = document.createElement("div");
    if (!paras.length) {
      const p = document.createElement("p");
      p.textContent = "Esta página no tiene texto seleccionable (puede ser una imagen o un PDF escaneado).";
      box.append(p);
    }
    paras.forEach((t) => {
      const p = document.createElement("p");
      p.textContent = t;
      box.append(p);
    });
    wrapText(box);
    return box;
  };

  S.build = async (prog) => {
    const out = new JSZip();
    const n = pdf.numPages;
    const esc = (s) => s.replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">");
    const X = '<?xml version="1.0" encoding="UTF-8"?>';
    const H = '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es">';
    const O = { createFolders: false };
    let man = "", sp = "", nav = "";

    out.file("mimetype", "application/epub+zip", { compression: "STORE", createFolders: false });
    out.file(
      "META-INF/container.xml",
      X +
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
      O
    );

    for (let i = 1; i <= n; i++) {
      const ps = await S.paras(i - 1);
      const body = ps.length ? ps.map((t) => "<p>" + esc(plainStr(t)) + "</p>").join("") : "<p> </p>";
      out.file("OEBPS/p" + i + ".xhtml", X + H + "<head><title>Página " + i + "</title></head><body>" + body + "</body></html>", O);
      man += '<item id="p' + i + '" href="p' + i + '.xhtml" media-type="application/xhtml+xml"/>';
      sp += '<itemref idref="p' + i + '"/>';
      nav += '<li><a href="p' + i + '.xhtml">Página ' + i + "</a></li>";
      prog(Math.round((i / n) * 100));
    }

    out.file("OEBPS/nav.xhtml", X + H + "<head><title>Índice</title></head><body><nav epub:type=\"toc\"><ol>" + nav + "</ol></nav></body></html>", O);
    out.file(
      "OEBPS/content.opf",
      X +
        '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:' +
        (crypto.randomUUID ? crypto.randomUUID() : Date.now()) +
        "</dc:identifier><dc:title>" +
        esc($("#btitle").textContent) +
        "</dc:title><dc:language>es</dc:language><meta property=\"dcterms:modified\">" +
        new Date().toISOString().slice(0, 19) +
        "Z</meta></metadata><manifest><item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/>" +
        man +
        "</manifest><spine>" +
        sp +
        "</spine></package>",
      O
    );

    return out.generateAsync({ type: "blob", mimeType: "application/epub+zip" });
  };

  let title = "";
  try {
    title = ((await pdf.getMetadata()).info.Title || "").trim();
  } catch (e) {}
  return title;
}

/* ---------- lector ---------- */
function say(t, err) {
  const m = $("#msg");
  m.hidden = !t;
  m.textContent = t || "";
  m.className = err ? "err" : "";
}

async function go(i) {
  if (i < 0 || i >= S.items.length) return;
  const t = ++tok;
  S.i = i;
  $("#sel").value = i;
  $("#prev").disabled = $("#prev2").disabled = i === 0;
  $("#next").disabled = $("#next2").disabled = i === S.items.length - 1;

  const pg = $("#page");
  pg.setAttribute("aria-busy", "true");
  let el;
  try {
    el = await S.render(i);
  } catch (e) {
    el = document.createElement("p");
    el.textContent = "No se pudo mostrar esta sección (" + e.message + ").";
  }
  if (t !== tok) return;

  pg.replaceChildren(el);
  pg.removeAttribute("aria-busy");
  apply();
  window.scrollTo(0, 0);
}

async function openFile(f) {
  if (!f) return;
  say("Abriendo " + f.name + "…");
  try {
    if (typeof JSZip === "undefined" || typeof pdfjsLib === "undefined") {
      throw new Error("no se pudieron cargar las librerías, revisa tu conexión");
    }
    const buf = await f.arrayBuffer();
    const h = String.fromCharCode(...new Uint8Array(buf.slice(0, 4)));
    let title;
    if (h === "%PDF") title = await openPdf(buf);
    else if (h.startsWith("PK")) title = await openEpub(buf);
    else throw new Error("formato no compatible, usa un archivo .epub o .pdf");

    $("#btitle").textContent = title || f.name.replace(/\.(epub|pdf)$/i, "");
    const sel = $("#sel");
    sel.replaceChildren();
    S.items.forEach((s, k) => {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = k + 1 + ". " + s.label;
      sel.append(o);
    });

    S.base = f.name.replace(/\.(epub|pdf)$/i, "");
    dlUpdate();
    $("#welcome").hidden = true;
    $("#reader").hidden = false;
    say("");
    await go(0);
  } catch (e) {
    say("No se pudo abrir el archivo: " + e.message + ".", true);
  }
}

/* ---------- eventos ---------- */
$("#addBtn").onclick = addName;
$("#nameIn").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addName();
});

const fi = $("#file");
$("#open").onclick = $("#pick").onclick = () => fi.click();
fi.onchange = () => {
  openFile(fi.files[0]);
  fi.value = "";
};

["dragover", "dragenter"].forEach((t) =>
  addEventListener(t, (e) => {
    e.preventDefault();
    $("#drop").classList.add("over");
  })
);
["dragleave", "drop"].forEach((t) =>
  addEventListener(t, (e) => {
    e.preventDefault();
    $("#drop").classList.remove("over");
  })
);
addEventListener("drop", (e) => {
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) openFile(f);
});

$("#prev").onclick = $("#prev2").onclick = () => go(S.i - 1);
$("#next").onclick = $("#next2").onclick = () => go(S.i + 1);
$("#sel").onchange = (e) => go(+e.target.value);

$("#page").addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  e.preventDefault();
  const h = a.getAttribute("href");
  if (/^https?:/i.test(h)) {
    window.open(h, "_blank", "noopener,noreferrer");
    return;
  }
  if (S.epub) {
    const p = resolve(S.items[S.i].path, h);
    const k = S.items.findIndex((s) => s.path === p);
    if (k >= 0) go(k);
  }
});

addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,textarea") || e.metaKey || e.ctrlKey || e.altKey || $("#reader").hidden) return;
  if (e.key === "ArrowRight") go(S.i + 1);
  else if (e.key === "ArrowLeft") go(S.i - 1);
});

/* tamaño de letra, resaltado y tema */
let fs = +(rd("tn_fs") || 19);
function setFs(v) {
  fs = Math.min(30, Math.max(14, v));
  root.style.setProperty("--fs", fs + "px");
  wr("tn_fs", fs);
}
setFs(fs);

$("#fm").onclick = () => setFs(fs - 1);
$("#fp").onclick = () => setFs(fs + 1);

if (rd("tn_hl") === "0") {
  document.body.classList.remove("hl");
  $("#hlb").classList.remove("on");
}
$("#hlb").onclick = (e) => {
  const on = document.body.classList.toggle("hl");
  e.currentTarget.classList.toggle("on", on);
  wr("tn_hl", on ? "1" : "0");
};

const th = rd("tn_theme");
if (th) root.dataset.theme = th;
$("#theme").onclick = () => {
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  wr("tn_theme", root.dataset.theme);
};

/* descarga */
let dls = null;
function dlUpdate() {
  $("#dl").hidden = !(dls && S.items.length);
}
(async () => {
  try {
    if (window.claude && claude.use) dls = await claude.use("downloads");
  } catch (e) {}
  dlUpdate();
})();

$("#dl").onclick = async () => {
  if (!cur) {
    say("Elige un nombre antes de descargar.", true);
    return;
  }
  const b = $("#dl");
  const old = b.textContent;
  b.disabled = true;
  b.textContent = "Preparando…";
  try {
    const blob = await S.build((p) => {
      b.textContent = "Preparando " + p + "%";
    });
    await dls.save({ filename: S.base + " - " + cur + ".epub", data: blob });
    say("Archivo listo.");
    setTimeout(() => say(""), 3500);
  } catch (e) {
    if (!e || e.code !== "declined") {
      say("No se pudo descargar: " + ((e && e.message) || e) + ".", true);
    }
  }
  b.disabled = false;
  b.textContent = old;
};

chips();
apply();