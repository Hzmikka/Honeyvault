require("./ts-loader.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { POST } = require("../app/api/checklist/route.ts");
const { checklistEmail } = require("../lib/checklistLead.ts");

const checks = [true, true, true, true, true, true, false, true, false, ...Array(9).fill(false)];
const body = { name: "Ana", business: "Dulce Ana", contact: "ana@example.com", message: "Hola", checks };
const request = data => new Request("http://localhost/api/checklist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

async function withEnv(env, fn) {
  const saved = { key: process.env.RESEND_API_KEY, fetch: global.fetch };
  if (env.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = env.key;
  try { return await fn(); } finally {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = saved.key;
  }
}

test("email summarizes complete and missing pieces, even when incomplete", () => {
  const { subject, text } = checklistEmail({ ...body, checks });
  assert.match(subject, /Dulce Ana · 2\/6 piezas/);
  assert.match(text, /Tiene: Catálogo, Cajas cerradas/);
  assert.match(text, /Le falta: Horario real, Cobertura de entrega/);
});

test("rejects a missing or invalid contact and a malformed checklist", async () => {
  for (const data of [{ ...body, contact: "" }, { ...body, contact: "abc" }, { ...body, checks: [true] }, null, []]) {
    assert.equal((await POST(request(data))).status, 400);
  }
});

test("without RESEND_API_KEY it answers not-configured and sends nothing", async () => {
  await withEnv({ key: undefined }, async () => {
    let calls = 0;
    global.fetch = async () => { calls++; throw new Error("must not send"); };
    const response = await POST(request(body));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "not-configured");
    assert.equal(calls, 0);
  });
});

test("with a key it sends one email to the studio with reply-to", async () => {
  await withEnv({ key: "test-key" }, async () => {
    const sent = [];
    global.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response("{}", { status: 200 }); };
    const response = await POST(request(body));
    assert.equal(response.status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, "https://api.resend.com/emails");
    assert.deepEqual(sent[0].body.to, ["celestewebstudio@gmail.com"]);
    assert.equal(sent[0].body.reply_to, "ana@example.com");
  });
});

test("honeypot submissions succeed silently without sending", async () => {
  await withEnv({ key: "test-key" }, async () => {
    let calls = 0;
    global.fetch = async () => { calls++; return new Response("{}"); };
    const response = await POST(request({ ...body, website: "spam" }));
    assert.equal(response.status, 200);
    assert.equal(calls, 0);
  });
});
