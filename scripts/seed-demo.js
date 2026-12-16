// Seed local: crea admin de prueba, abre permisos de la API y carga productos de ejemplo.
// Uso: node scripts/seed-demo.js [ruta-assets-app] [archivo-credenciales]
// Por defecto: ../expociencia-eshop-app/assets y credenciales-prueba-local.json
// (ese archivo se genera con contrasenas aleatorias y NO se sube a git).
// Requiere Strapi corriendo en http://127.0.0.1:1337 (npm run develop).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const BASE = "http://127.0.0.1:1337";
const [assetsDirArg, credFileArg] = process.argv.slice(2);
const assetsDir = assetsDirArg || path.join(__dirname, "..", "..", "expociencia-eshop-app", "assets");
const credFile = credFileArg || path.join(__dirname, "..", "credenciales-prueba-local.json");

async function j(method, url, body, token, extra = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    ...extra,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${text.slice(0, 300)}`);
  return data;
}

(async () => {
  // 1) Admin de prueba
  let creds;
  if (fs.existsSync(credFile)) {
    creds = JSON.parse(fs.readFileSync(credFile, "utf8"));
  } else {
    creds = {
      admin: { email: "admin@local.test", password: "Adm1n!" + crypto.randomBytes(6).toString("hex") },
      appUser: { email: "cliente@local.test", username: "cliente", password: "Cli3nte!" + crypto.randomBytes(5).toString("hex") },
    };
    fs.writeFileSync(credFile, JSON.stringify(creds, null, 2));
  }
  const info = await j("GET", "/admin/init");
  if (info.data.hasAdmin === false) {
    await j("POST", "/admin/register-admin", {
      email: creds.admin.email,
      firstname: "Admin",
      lastname: "Local",
      password: creds.admin.password,
    });
    console.log("admin creado");
  } else console.log("admin ya existÃ­a");
  const login = await j("POST", "/admin/login", { email: creds.admin.email, password: creds.admin.password });
  const T = login.data.token;

  // 2) Permisos de roles
  const perms = {
    public: {
      "api::product": ["find", "findOne"],
      "api::home-banner": ["find", "findOne"],
    },
    authenticated: {
      "api::product": ["find", "findOne"],
      "api::home-banner": ["find", "findOne"],
      "api::wishlist": ["find", "findOne", "create", "update", "delete"],
      "api::address": ["find", "findOne", "create", "update", "delete"],
      "api::order": ["find", "findOne", "paymentOrder"],
      "plugin::users-permissions": null, // se trata aparte
    },
  };
  const roles = (await j("GET", "/users-permissions/roles", null, T)).roles;
  for (const r of roles) {
    const key = r.type;
    if (!perms[key]) continue;
    const full = (await j("GET", `/users-permissions/roles/${r.id}`, null, T)).role;
    for (const [api, actions] of Object.entries(perms[key])) {
      if (api === "plugin::users-permissions") {
        const up = full.permissions["plugin::users-permissions"].controllers;
        up.user.me.enabled = true;
        up.user.update.enabled = true;
        up.user.find.enabled = true;
        continue;
      }
      const ctrls = full.permissions[api].controllers;
      const ctrlName = Object.keys(ctrls)[0];
      for (const a of actions) {
        if (!ctrls[ctrlName][a]) throw new Error(`no existe ${api}.${ctrlName}.${a}`);
        ctrls[ctrlName][a].enabled = true;
      }
    }
    await j("PUT", `/users-permissions/roles/${r.id}`, { ...full, permissions: full.permissions }, T);
    console.log("permisos actualizados:", key);
  }

  // 3) Productos y banners de ejemplo (idempotente)
  const CM = "/content-manager/collection-types/";
  const files = (await j("GET", "/upload/files?pageSize=100", null, T)).results;
  async function upload(file) {
    const ex = files.find((x) => x.name === file);
    if (ex) return ex.id;
    const fd = new FormData();
    fd.append("files", new Blob([fs.readFileSync(path.join(assetsDir, file))], { type: "image/png" }), file);
    const out = await j("POST", "/upload", fd, T);
    return out[0].id;
  }
  const imgs = {};
  for (const f of ["icon.png", "logo.png", "splash.png", "adaptive-icon.png"]) imgs[f] = await upload(f);

  const productos = [
    { title: "Auriculares Bluetooth", price: 59.9, discount: 10, tags: "audio,tecnologia", main: "icon.png", chars: "## Características\n- Bluetooth 5.0\n- 30h de batería\n- Cancelación de ruido" },
    { title: "Teclado Mecánico", price: 89.5, discount: null, tags: "pc,perifericos", main: "logo.png", chars: "## Características\n- Switches rojos\n- Retroiluminación RGB" },
    { title: "Mouse Inalámbrico", price: 25, discount: 20, tags: "pc,perifericos", main: "adaptive-icon.png", chars: "## Características\n- 1600 DPI\n- Batería AA" },
    { title: "Monitor 24 pulgadas", price: 179.99, discount: 5, tags: "pc,monitores", main: "splash.png", chars: "## Características\n- Full HD\n- 75Hz\n- HDMI" },
  ];
  const have = (await j("GET", CM + "api::product.product?pageSize=100", null, T)).results;
  const ids = [];
  for (const p of productos) {
    let row = have.find((x) => x.title === p.title);
    if (!row) {
      row = await j("POST", CM + "api::product.product", {
        title: p.title, price: p.price, discount: p.discount, tags: p.tags,
        characteristics: p.chars, main_image: imgs[p.main], images: Object.values(imgs),
      }, T);
      row = row.data || row;
    }
    if (!row.publishedAt) await j("POST", `${CM}api::product.product/${row.id}/actions/publish`, {}, T);
    ids.push(row.id);
  }
  const hb = (await j("GET", CM + "api::home-banner.home-banner?pageSize=100", null, T)).results;
  for (let i = 0; i < 2; i++) {
    let b = hb.find((x) => x.position === i + 1);
    if (!b) {
      b = await j("POST", CM + "api::home-banner.home-banner", { banner: imgs["splash.png"], product: ids[i], position: i + 1 }, T);
      b = b.data || b;
    }
    if (!b.publishedAt) await j("POST", `${CM}api::home-banner.home-banner/${b.id}/actions/publish`, {}, T);
  }
  console.log("productos:", ids.length, "banners: 2");

  // 4) Usuario de la app (registro real por la API)
  try {
    await j("POST", "/api/auth/local/register", creds.appUser);
    console.log("usuario de la app creado");
  } catch (e) { console.log("usuario app:", e.message.slice(0, 120)); }
})().catch((e) => { console.error("ERROR", e.message, e.cause); process.exit(1); });



