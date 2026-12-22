// Revalidar apenas recursos estáticos do Herbário no cache HTTP do navegador.
// Sem cache próprio, recarga forçada ou interceptação de formulários e APIs.
const base = new URL(self.registration.scope);

self.addEventListener("activate", (evento) => {
  evento.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET" || pedido.cache !== "default") return;

  const url = new URL(pedido.url);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const caminho = url.pathname.slice(base.pathname.length);
  if (caminho !== "" && caminho !== "index.html" &&
      !/^(css\/.*\.css|js\/.*\.js|(?:assets\/)?[^/]+\.png)$/.test(caminho)) return;

  evento.respondWith(fetch(pedido, { cache: "no-cache" }));
});
