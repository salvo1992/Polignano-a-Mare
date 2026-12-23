import { createHash } from "node:crypto"

export const dynamic = "force-dynamic"

const style = `
*{box-sizing:border-box}
[hidden],html:lang(it) span[lang=en],html:lang(en) span[lang=it]{display:none}
body{margin:0;background:#f4f6f3;color:#123e4b;font:16px/1.5 system-ui,sans-serif}
main{max-width:620px;margin:auto;padding:16px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:4px 0 20px}
a{color:#125467;text-underline-offset:3px}
header a{font:24px Georgia,serif;text-decoration:none;letter-spacing:2px}
small{display:block;font:10px system-ui;letter-spacing:2px}
article{background:white;border-top:3px solid #aa814b;border-radius:12px;box-shadow:0 6px 30px #14424b10;padding:clamp(18px,5vw,36px)}
h1{font:normal clamp(27px,6vw,36px)/1.16 Georgia,serif;margin:0 0 12px;text-wrap:balance}
p{margin:6px 0}
fieldset{min-width:0;margin:0;border:0;padding:0}
legend,.label{padding:0;font-weight:600;display:block;margin-top:18px}
.stars{display:flex;gap:4px;margin:6px 0 0}
.stars label{position:relative;cursor:pointer;flex:0 1 50px;min-width:0}
.stars input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
b{display:block;text-align:center;color:#506971;background:#eff4f4;border-radius:8px;font:30px/48px system-ui}
input:checked+b,.stars label:has(~ label input:checked) b{color:#935c10;background:#fbf1d9}
input:checked+b{box-shadow:inset 0 0 0 2px}
input:focus-visible+b,:focus-visible{outline:3px solid #08788b;outline-offset:3px}
select,textarea,#author,button{font:inherit;border:1px solid #89a0a5;border-radius:8px;padding:10px;color:inherit;background:white}
textarea,#author{width:100%;display:block;margin:6px 0;resize:vertical}
.hint,footer{font-size:14px;color:#425f66}
.agree{display:flex;gap:10px;font-size:15px;margin-top:20px;align-items:flex-start}
#consent{flex:none;width:20px;height:20px;margin:2px 0;accent-color:#105569}
button{display:block;width:100%;font-weight:600;background:#105569;color:white;padding:13px;border:0;cursor:pointer;margin-top:18px}
button:disabled{opacity:.65;cursor:wait}
[role=alert]{color:#9e2b23;font-weight:600}
footer{margin:20px 0;overflow-wrap:anywhere}
`

// Keep the invitation in this closure only. Never put it in the document or a query string.
const script = String.raw`
(() => {
  let token = location.hash.slice(1)
  try { history.replaceState(null, "", location.pathname) } catch { token = "" }
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) token = ""
  document.addEventListener("DOMContentLoaded", () => {
    const el = id => document.getElementById(id)
    const form = el("review"), lang = el("language")
    lang.value = /^it/i.test(navigator.language) ? "it" : "en"
    function translate() {
      document.documentElement.lang = lang.value
      document.title = (lang.value === "it" ? "La tua recensione" : "Your review") + " | AL 22 Suite & Spa"
    }
    translate()
    lang.onchange = translate
    if (!token) return
    el("missing").hidden = true
    form.hidden = false
    function showError(id, field) {
      for (const p of form.querySelectorAll("[role=alert]")) p.hidden = p.id !== id
      if (field) field.focus()
    }
    function finish(id) {
      token = ""
      form.reset()
      form.hidden = true
      el(id).hidden = false
      el(id).focus()
    }
    form.onsubmit = async event => {
      event.preventDefault()
      if (!token || el("fields").disabled) return
      const author = el("author").value.trim()
      const text = el("text").value.trim()
      const rating = Number(form.elements.rating.value)
      if (!(rating >= 1 && rating <= 5 && Number.isInteger(rating))) return showError("score", el("star1"))
      if (author && (author.length > 30 || !/^\p{L}[\p{L}\p{M}]*(?:[-'’]\p{L}[\p{L}\p{M}]*)*\.?$/u.test(author))) {
        return showError("name", el("author"))
      }
      if (text.length < 8 || text.length > 700) return showError("length", el("text"))
      if (/[<>@\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]|(?:https?|ftp):|www\.|(?:\d[\s().+-]*){7}|\b[\p{L}\d-]+\.(?:com|net|it|org|io|eu|me|co|info|biz|app|dev|ly|es|fr|de|uk)\b/iu.test(text)) {
        return showError("contacts", el("text"))
      }
      if (!el("consent").checked) return showError("permission", el("consent"))
      showError("")
      el("fields").disabled = true
      el("send").hidden = true
      el("sending").hidden = false
      try {
        const response = await fetch("/api/guest-reviews", {
          method: "POST", mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, author, text, rating, consent: true })
        })
        if (response.ok) finish("thanks")
        else if (response.status === 410) finish("expired")
        else showError(response.status === 400 ? "invalid" : "retry")
      } catch { showError("retry") }
      finally {
        el("fields").disabled = false
        el("send").hidden = false
        el("sending").hidden = true
      }
    }
  })
})()
`

// All copy is static. Changing language keeps the draft intact.
function copy(it: string, en: string) {
  return `<span lang="it">${it}</span><span lang="en">${en}</span>`
}

const stars = [1, 2, 3, 4, 5].map(n => `
  <label><input id="star${n}" type="radio" name="rating" value="${n}" aria-label="${n}/5" required>
  <b aria-hidden="true">★</b></label>`).join("")

const html = `<!doctype html>
<html lang="it"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>La tua recensione | AL 22 Suite &amp; Spa</title>
<script>${script}</script><style>${style}</style>
</head><body>
<main>
  <header>
    <a href="/">AL 22<small>SUITE &amp; SPA</small></a>
    <select id="language" aria-label="Lingua / Language">
      <option lang="it" value="it">Italiano</option><option lang="en" value="en">English</option>
    </select>
  </header>
  <article>
    <div id="missing">
      <h1>${copy("Recensioni su invito", "Reviews by invitation")}</h1>
      <p>${copy("Per lasciare una recensione, apri il link completo ricevuto dopo il soggiorno.", "To leave a review, open the full invitation link you received after your stay.")}</p>
      <noscript>Attiva JavaScript per continuare. Please enable JavaScript to continue.</noscript>
    </div>
    <div id="expired" tabindex="-1" hidden>
      <h1>${copy("Invito non più valido", "Invitation no longer valid")}</h1>
      <p>${copy("Il link è scaduto o è già stato utilizzato.", "This link has expired or has already been used.")}</p>
    </div>
    <div id="thanks" tabindex="-1" hidden>
      <h1>${copy("Grazie per la recensione", "Thank you for your review")}</h1>
      <p>${copy("Abbiamo ricevuto la tua recensione. Prima della pubblicazione il gestore controllerà che non ci siano dati privati o spam.", "Your review has been received. The host will check it for private information and spam before publication.")}</p>
    </div>
    <form id="review" method="post" autocomplete="off" novalidate hidden>
      <h1>${copy("Come è andato il soggiorno?", "How was your stay?")}</h1>
      <fieldset id="fields">
        <legend>${copy("Il tuo voto da 1 a 5 stelle", "Your rating from 1 to 5 stars")}</legend>
        <div class="stars">${stars}</div>
        <p id="score" role="alert" hidden>${copy("Scegli da 1 a 5 stelle.", "Select 1 to 5 stars.")}</p>
        <label class="label" for="author">${copy("Nome pubblico (facoltativo)", "Public name (optional)")}</label>
        <input id="author" type="text" maxlength="30" aria-describedby="nameHint">
        <p id="nameHint" class="hint">${copy("Solo il nome o l’iniziale. Se lasci il campo vuoto, apparirà “Ospite”.", "First name or initial only. Leave blank to be shown as “Ospite” (Guest).")}</p>
        <p id="name" role="alert" hidden>${copy("Usa solo il nome o l’iniziale, senza cognome o numeri.", "Use your first name or initial only, without surnames or numbers.")}</p>
        <label class="label" for="text">${copy("La tua recensione", "Your review")}</label>
        <textarea id="text" rows="4" minlength="8" maxlength="700" required aria-describedby="textHint"></textarea>
        <p id="textHint" class="hint">${copy("Da 8 a 700 caratteri. Evita dati personali, recapiti e link.", "8 to 700 characters. Omit personal details, contact information and links.")}</p>
        <p id="length" role="alert" hidden>${copy("Scrivi da 8 a 700 caratteri.", "Write between 8 and 700 characters.")}</p>
        <p id="contacts" role="alert" hidden>${copy("Rimuovi contatti, email e link dal testo.", "Remove contact details, emails and links from the text.")}</p>
        <label class="agree"><input id="consent" type="checkbox" required>
          ${copy("Acconsento alla pubblicazione su questo sito di testo, voto, data e nome pubblico scelto. Prima di pubblicare, il gestore verifica la privacy e l’assenza di spam, indipendentemente dal voto.",
            "I agree to the publication of my review text, rating, date and chosen public name on this website. The host checks for private information and spam before publication, regardless of rating.")}
        </label>
        <p id="permission" role="alert" hidden>${copy("Per inviare la recensione serve il consenso alla pubblicazione.", "Consent to publication is required to submit a review.")}</p>
        <button type="submit"><span id="send">${copy("Invia recensione", "Submit review")}</span><span id="sending" hidden>${copy("Invio in corso…", "Sending…")}</span></button>
      </fieldset>
      <p id="invalid" role="alert" hidden>${copy("Controlla il nome e il testo. Rimuovi eventuali recapiti o link.", "Check your name and review. Remove any contact details or links.")}</p>
      <p id="retry" role="alert" hidden>${copy("Invio non riuscito. Riprova tra poco.", "Unable to submit. Please try again shortly.")}</p>
    </form>
  </article>
  <footer>
    <p><a href="/privacy" target="_blank" rel="noopener noreferrer">${copy("Informativa privacy", "Privacy notice")}</a></p>
    <p>${copy("Per chiedere la rimozione scrivi a", "To request removal, email")}
      <a href="mailto:progettocale@gmail.com">progettocale@gmail.com</a>.</p>
    <a href="/">${copy("Torna al sito", "Back to the website")}</a>
  </footer>
</main></body></html>`

function hash(value: string) {
  return "'sha256-" + createHash("sha256").update(value).digest("base64") + "'"
}

export function GET() {
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src ${hash(script)}; style-src ${hash(style)}; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    },
  })
}
