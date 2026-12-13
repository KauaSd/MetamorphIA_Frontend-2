import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { once } from "node:events";

let server, browser, origin;
before(async () => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","0"], {windowsHide:true,stdio:["ignore","pipe","inherit"]});
  for await (const line of server.stdout) {
    origin ||= line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (origin && line.toString().includes("Ready")) break;
  }
  assert.ok(origin);
  browser = await chromium.launch({channel:"msedge",headless:true});
});
after(async () => {
  await browser?.close();
  if (server?.pid && server.exitCode === null) {
    const closed = once(server,"exit");
    server.kill();
    await closed;
  }
});
async function pagina(t, dados = {}) {
  const page = await browser.newPage({serviceWorkers:"block"});
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    return route.fulfill({json:dados[url.pathname === "/alunos/7/dashboard" ? "/AI/dashboard/aluno/7" : url.pathname] ?? [], headers:{"access-control-allow-origin":origin}});
  });
  return page;
}

test("login permite conferir a senha e ocultá-la novamente", async t => {
  const page = await pagina(t);
  await page.goto(origin+"/auth/login");
  const senha = page.getByPlaceholder("Digite sua senha");
  await senha.fill("Ficticia!123");
  assert.equal(await senha.getAttribute("type"), "password");
  await page.getByRole("button",{name:"Mostrar senha"}).click();
  assert.equal(await senha.getAttribute("type"), "text");
  await page.getByRole("button",{name:"Ocultar senha"}).click();
  assert.equal(await senha.getAttribute("type"), "password");
});

async function painel(t, extras = {}) {
  const page = await pagina(t, {
    "/autenticar/me": {id_usuario:1,nome_usuario:"Docente QA",tipo_usuario:"normal"},
    "/escolas":[{id_escola:1,nome_escola:"Escola QA"}],
    "/turma":[{id_turma:1,nome_turma:"3º A",id_escola:1,disciplinas:["Matemática"]}],
    "/Alunos":[{id_aluno:7,nome_aluno:"Estudante QA",id_turma:1,desc_aluno:"Observação inicial"}],
    "/AI/dashboard/aluno/7": {peis_por_disciplina:{total:1,concluidos:1,todos_concluidos:true,disciplinas:[]},...extras},
  });
  await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
  await page.goto(origin+"/dashboardAluno?id=7");
  await page.getByText("Perfil do Aluno",{exact:true}).waitFor();
  return page;
}

test("docente encontra a edição do perfil pelo nome acessível", async t => {
  const page = await painel(t);
  await page.getByRole("button",{name:"Editar perfil do aluno"}).click();
  assert.equal(await page.locator("textarea").inputValue(),"Observação inicial");
});

test("falha ao salvar mantém o texto em edição no aluno correto", async t => {
  const page = await painel(t);
  await page.route("**/Alunos/7/descricao", route => route.fulfill({
    status:403, json:{detail:"Sem permissão"},headers:{"access-control-allow-origin":origin}
  }));
  await page.getByRole("button",{name:"Editar perfil do aluno"}).click();
  await page.locator("textarea").fill("Anotação pendente");
  await page.getByRole("button",{name:"Salvar",exact:true}).click();
  await page.getByText("Perfil não salvo",{exact:true}).waitFor();
  assert.equal(await page.locator("textarea").inputValue(),"Anotação pendente");
});

test("turma com série só permite salvar após escolher matéria", async t => {
  const page = await pagina(t, {
    "/autenticar/me": {id_usuario:2,tipo_usuario:"adm_institucional",permissoes:{eh_admin_rede:true,pode_gerenciar_turmas:true}},
    "/escolas":[{id_escola:1,nome_escola:"Escola QA"}],
  });
  await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
  await page.goto(origin+"/turmas");
  await page.getByRole("button",{name:"Criar Turma"}).first().click();
  await page.getByText("ex.: 3º ano",{exact:true}).click();
  await page.getByText("3º ano",{exact:true}).click();
  const salvar = page.getByRole("button",{name:"Salvar",exact:true});
  assert.ok(await salvar.isDisabled());
  await page.getByText("Matemática",{exact:true}).click();
  assert.ok(await salvar.isEnabled());
});


test("painel no celular não exige rolagem horizontal e diferencia ausência de registro", async t => {
  const page = await painel(t);
  await page.setViewportSize({width:390,height:844});
  await page.getByText("Sem observação registrada",{exact:true}).waitFor();
  await page.getByText("Ainda não há metas registradas para este bimestre.",{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
});

test("painel preenchido mantém status em uma linha e dá contraste às metas", async t => {
  const page = await painel(t, {metas_bimestre:[{titulo:"Contar objetos",status:"em_progresso"}]});
  await page.setViewportSize({width:1440,height:900});
  const status = page.getByText(/Status:/).first();
  await status.waitFor();
  assert.ok(await status.evaluate(el=>el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight)+1));
  const meta = page.getByText("Em progresso",{exact:true});
  assert.ok(await meta.evaluate(el=>{
    const luminancia = cor => cor.match(/\d+/g).slice(0,3).map(x=>Number(x)/255)
      .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
      .reduce((s,x,i)=>s+x*[0.2126,0.7152,0.0722][i],0);
    const css=getComputedStyle(el);
    const a=luminancia(css.color), b=luminancia(css.backgroundColor);
    return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)>=4.5;
  }));
});

test("acompanhamento compara observações da mesma matéria e valida sugestão revisada", async t => {
  const page = await painel(t);
  const ano = new Date().getFullYear();
  const registros = [{ano,bimestre:1,disciplina:"Matemática",observacao:"Com apoio constante",criado_em:"2026-02-02T15:00:00Z"}];
  const headers = {"access-control-allow-origin":origin};
  await page.route("**/Alunos/7/acompanhamento", route=>{
    if(route.request().method()==="POST"){
      registros.unshift({...route.request().postDataJSON(),criado_em:"2026-05-20T17:00:00Z"});
      return route.fulfill({json:registros[0],headers,status:201});
    }
    return route.fulfill({json:registros,headers});
  });
  await page.route("**/AI/perguntar", route=>{
    const {pergunta} = route.request().postDataJSON();
    assert.ok(pergunta.includes("Matemática"));
    assert.doesNotMatch(pergunta,/Estudante QA|Com apoio constante|Com uma pista/);
    return route.fulfill({json:{resposta:"Usar tampinhas."},headers});
  });
  await page.reload();
  const botao = name=>page.getByRole("button",{name,exact:true});
  await botao("Novo registro").click();
  await page.getByRole("combobox", {name:"Bimestre", exact:true}).selectOption("2");
  await page.getByLabel("Observação", {exact:true}).fill("Com uma pista");
  await botao("Gerar sugestão").click();
  await botao("Revisar").click();
  await page.getByLabel("Sugestão para a próxima aula").fill("Usar cartões.");
  await botao("Validar sugestão").click();
  await page.getByText("Usar cartões.",{exact:true}).waitFor();
  await page.reload();
  for(const texto of ["Com apoio constante","Com uma pista","Usar cartões."])
    await page.getByText(texto,{exact:true}).waitFor();
  assert.equal(registros.length,2);
});

test("política explica os registros bimestrais e o processamento externo de IA", async t => {
  const page = await pagina(t);
  await page.goto(origin+"/privacidade");
  const texto = await page.locator("body").innerText();
  assert.match(texto, /observações bimestrais/i);
  assert.match(texto, /Groq/);
  assert.match(texto, /armazenamento local/i);
});
