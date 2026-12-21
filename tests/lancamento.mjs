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
    return route.fulfill({json:dados[url.pathname === "/alunos/7/dashboard" ? "/AI/dashboard/aluno/7" : url.pathname] ?? [], headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true"}});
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
  await page.getByText("Nenhum indicador registrado",{exact:true}).waitFor({timeout:4000});
  assert.equal(await page.locator('img[src*="indicadores-vazio"]').count(),1);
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
  await page.route("**/AI/acompanhamento/aluno/7/sugestao", route=>{
    assert.deepEqual(route.request().postDataJSON(),{
      disciplina:"Matemática",foco:"Foco e atenção",bimestre:2,observacao:"Com uma pista"
    });
    return route.fulfill({json:{resposta:"Usar tampinhas."},headers});
  });
  await page.reload();
  const botao = name=>page.getByRole("button",{name,exact:true});
  await botao("Novo registro").click();
  await botao("Bimestre: 1º bimestre").click();
  await botao("2º bimestre").click();
  await botao("Foco: Autonomia nas atividades").click();
  await botao("Foco e atenção").click();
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
  assert.equal(registros[0].bimestre,2);
});

test("política explica os registros bimestrais e o processamento externo de IA", async t => {
  const page = await pagina(t);
  await page.goto(origin+"/privacidade");
  const texto = await page.locator("body").innerText();
  assert.match(texto, /observações bimestrais/i);
  assert.match(texto, /Groq/);
  assert.match(texto, /armazenamento local/i);
});

test("docente solicita acesso pelo código e recebe confirmação de espera", async t => {
  const page = await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",identificacao_feita:true,tutorial_visto:true}});
  await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
  await page.route("**/escolas/solicitacoes",route=>{
    assert.equal(route.request().postDataJSON().codigo_convite,"ESC-482961");
    return route.fulfill({status:202,json:{status:"solicitado"},headers:{"access-control-allow-origin":origin}});
  });
  await page.goto(origin+"/escolas");
  await page.getByRole("button",{name:"Entrar com código"}).click();
  await page.getByPlaceholder("Digite o código").fill("ESC-482961");
  await page.getByRole("button",{name:"Solicitar acesso"}).click();
  await page.getByText("Solicitação enviada",{exact:true}).waitFor();
});

test("rede solicita contato no Institucional+ e recebe confirmação", async t=>{
  const page=await pagina(t);
  await page.route("**/escolas/contato-rede", route=>{
    assert.equal(route.request().postDataJSON().email,"rede@example.org");
    return route.fulfill({status:201,json:{email_enviado:false},headers:{"access-control-allow-origin":origin}});
  });
  await page.goto(origin+"/planos/institucional");
  await page.getByText("2 ou mais",{exact:true}).click();
  await page.getByRole("button",{name:"Continuar"}).click();
  await page.getByPlaceholder("Digite seu e-mail").fill("rede@example.org");
  await page.getByRole("button",{name:"Enviar"}).click();
  await page.getByText("Pedido registrado",{exact:true}).waitFor();
});

test("admin navega em 30 solicitações, pesquisa e aprova sem sair da página", async t=>{
 const pendentes = Array.from({length:30},(_,i)=>({id:i+1,nome:"Docente "+(i+1),email:"d"+(i+1)+"@example.org"}));
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"adm_escola",tutorial_visto:true,modo_ativo:"administrador",permissoes:{pode_acessar_painel_adm:true}},"/escolas":[{id_escola:1,nome_escola:"Escola Horizonte",plano:"institucional",institucional:true,papel:"adm",codigo_convite:"ESC-482961"}],
 "/escolas/1/convites":pendentes.map(p=>({id_convite:p.id,status:"solicitado",email_convidado:p.email}))});
 await page.route("**/escolas/1/solicitacoes**",route=>{
    const req=route.request(), url=new URL(req.url()), headers={"access-control-allow-origin":origin};
    if(req.method()==="POST"){
      assert.equal(req.postDataJSON().aprovar,true);
      assert.ok(url.pathname.endsWith("/30"));
      pendentes.pop();
      return route.fulfill({headers,json:{status:"aceito"}});
    }
    const filtrados=pendentes.filter(x=>x.email.includes(url.searchParams.get("busca")||""));
    const inicio=(Number(url.searchParams.get("pagina")||1)-1)*8;
    return route.fulfill({headers,json:{itens:filtrados.slice(inicio,inicio+8),total:pendentes.length,filtrados:filtrados.length}});
 });
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 await page.goto(origin+"/dashboardEscola?id=1");
 await page.getByRole("link",{name:/Solicitações.*30/}).click();
 await page.getByText("Docente 1",{exact:true}).waitFor();
 assert.equal(await page.getByRole("button",{name:"Aprovar"}).count(),8);
 await page.getByRole("button",{name:"Página 4",exact:true}).click();
 await page.getByText("Docente 30",{exact:true}).waitFor();
 await page.getByPlaceholder("Buscar por nome ou e-mail").fill("d30@");
 await page.getByText("1 a 1 de 1 solicitação",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Aprovar"}).click();
 await page.getByText("29 pendentes").waitFor();
});

test("pagamento único distingue semestre, ano e renovação automática",async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal"}});
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 for (const [rota,total] of [["comprar","242,46"],["institucional","1.079,46"]]) {
   await page.goto(origin+"/planos/"+rota);
   if(rota==="institucional")await page.getByText("Continuar",{exact:true}).click();
   await page.getByRole("button",{name:/6 meses/}).click();
   await page.getByText(/não há renovação automática/i).waitFor();
   assert.ok((await page.getByText("Total a pagar hoje",{exact:true}).locator("..").innerText()).includes(total));
   assert.equal(await page.getByText(/Estou ciente de que meu plano/).count(),0);
   await page.getByRole("button",{name:/Assinatura.*Renova todo mês/i}).click();
   await page.getByText(/Estou ciente de que meu plano/).waitFor();
 }
});

test("cancelar exige confirmação e mantém o período já pago",async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"pro",plano:"pro",tutorial_visto:true}});
 let cancelado=false;
 await page.route("**/pagamentos/assinaturas**",route=>{
   if(route.request().method()==="POST")cancelado=true;
   return route.fulfill({headers:{"access-control-allow-origin":origin},json:cancelado?[]:[{contrato:4,plano:"pro",estado:"authorized",data_fim:"2027-01-13",valor:44.90}]});
 });
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 await page.goto(origin+"/escolas");
 await page.getByRole("button",{name:"Configurações"}).first().click();
 await page.getByText("Plano",{exact:true}).first().click();
 await page.getByText("Cancelar renovação",{exact:true}).click();
 assert.equal(cancelado,false);
 await page.getByText("Confirmar cancelamento",{exact:true}).click();
 await page.getByText(/Renovação cancelada.*13\/01\/2027/).waitFor();
 assert.equal(cancelado,true);
});

test("ao editar uma turma, a matéria antiga não fica marcada de forma invisível",async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true},
 "/escolas":[{id_escola:1,nome_escola:"Escola Horizonte"}]});
 let materias=["Educação Física"];
 await page.route("**/turma{,/1}",route=>{
   const req=route.request();
   if(req.method()==="PUT")materias=req.postDataJSON().disciplinas;
   const turma={id_turma:1,id_escola:1,nome_turma:"3º ano A",serie_ano:"3º ano",letra:"A",disciplinas:materias};
   return route.fulfill({json:req.method()==="PUT"?turma:[turma],headers:{"access-control-allow-origin":origin}});
 });
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 await page.goto(origin+"/turmas");
 const editar=async()=>{
   await page.getByRole("button",{name:/Opcoes da turma/}).click();
   await page.getByText("Editar",{exact:true}).click();
 };
 await editar();
 const salvar=page.getByRole("button",{name:"Salvar",exact:true});
 await page.getByText("Ed. Física",{exact:true}).click();
 assert.ok(await salvar.isDisabled());
 await page.getByText("Geografia",{exact:true}).click();
 await salvar.click();
 await salvar.waitFor({state:"hidden"});
 await page.reload();
 await editar();
 await page.getByText("Geografia",{exact:true}).click();
 assert.ok(await salvar.isDisabled());
});

test("ao vencer o Pro a seleção permite só duas turmas e cinco alunos por turma", async t=>{
 const turmas = [1,2,3].map(id=>({id_turma:id,id_escola:1,nome_turma:"Sala "+id}));
 const alunos = [1,2,3,4,5,6].map(id=>({id_aluno:id,id_turma:1,nome_aluno:"Aluno "+id}));
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true,selecao_obrigatoria:true},
 "/escolas":[{id_escola:1,nome_escola:"Escola Horizonte"}],"/turma":turmas,"/Alunos":alunos,
 "/planos/selecao":{disponivel:true,obrigatoria:true,escolas:[1],turmas:{1:1,2:1,3:1},alunos:{1:1,2:1,3:1,4:1,5:1,6:1},arquivados:{}}});
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 await page.goto(origin+"/escolas");
 await page.getByRole("heading",{name:"Escolher registros ativos"}).waitFor();
 const marcar=nome=>page.getByRole("checkbox",{name:nome,exact:true});
 await marcar("Escola Horizonte").check();
 await marcar("Sala 1").check();
 await marcar("Sala 2").check();
 assert.ok(await marcar("Sala 3").isDisabled());
 for(let i=1;i<=5;i++)await marcar("Aluno "+i).check();
 assert.ok(await marcar("Aluno 6").isDisabled());
});

test("retorno consulta o pagamento específico antes de liberar o plano", async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",plano:"pro",tutorial_visto:true}});
 await page.addInitScript(()=>{
   localStorage.setItem("metamorphia:auth:token","local");
   sessionStorage.setItem("metamorphia:pgto:pro","72");
 });
 let consultas=0;
 await page.route("**/pagamentos/72",route=>route.fulfill({json:{id_pgto:72,plano:"pro",status_pagamento:++consultas===1?"Pendente":"Pago",permissoes_liberadas:true},headers:{"access-control-allow-origin":origin}}));
 await page.goto(origin+"/planos/comprar?status=approved");
 await page.waitForURL("**/escolas",{timeout:9000});
 assert.ok(consultas>=2);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem("metamorphia:pgto:pro")),null);
});

test("retorno institucional aguarda a liberação do contrato",async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true}});
 await page.addInitScript(()=>{
   localStorage.setItem("metamorphia:auth:token","local");
   sessionStorage.setItem("metamorphia:pgto:institucional","74");
 });
 let consultas=0;
 await page.route("**/pagamentos/74",route=>route.fulfill({json:{id_pgto:74,plano:"institucional",status_pagamento:"Pago",permissoes_liberadas:++consultas>1},headers:{"access-control-allow-origin":origin}}));
 await page.goto(origin+"/planos/institucional?status=approved");
 await page.waitForURL("**/escolas",{timeout:10000});
 assert.ok(consultas>=2);
});

test("sessão salva volta ao painel e renova o acesso ao reabrir o login",async t=>{
 const page=await pagina(t,{"/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true},
 "/autenticar/refresh":{access_token:"renovado",refresh_token:"novo"}});
 await page.goto(origin+"/auth/login");
 await page.evaluate(()=>{
   localStorage.setItem("metamorphia:auth:token","a."+btoa(JSON.stringify({exp:1}))+".b");
   localStorage.setItem("metamorphia:auth:refresh_token","anterior");
 });
 await page.goto(origin+"/");
 await page.waitForURL("**/alunos",{timeout:4000});
 assert.equal(await page.evaluate(()=>localStorage.getItem("metamorphia:auth:refresh_token")),"novo");
 await page.goto(origin+"/auth/login");
 await page.waitForURL("**/alunos",{timeout:4000});
});

test("Comprar exige login e retoma o Pro, e sair impede nova entrada", async t=>{
 const page=await pagina(t,{
   "/autenticar/login":{access_token:"sessao",refresh_token:"renovar"},
   "/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true}
 });
 await page.goto(origin+"/");
 await page.getByText("Comprar",{exact:true}).first().click();
 await page.getByPlaceholder("Digite sua senha").waitFor();
 assert.equal(new URL(page.url()).pathname,"/auth/login");
 await page.getByPlaceholder("Digite seu telefone ou e-mail").fill("docente@example.org");
 await page.getByPlaceholder("Digite sua senha").fill("Ficticia!123");
 await page.getByRole("button",{name:"Entrar",exact:true}).click();
 await page.waitForURL("**/planos/comprar",{timeout:5000});
 await page.getByRole("button",{name:/6 meses/}).waitFor();
 await page.goto(origin+"/escolas");
 await page.getByRole("button",{name:"Configurações"}).first().click();
 await page.getByText("Conta",{exact:true}).first().click();
 await page.getByRole("button",{name:"Sair",exact:true}).first().click();
 await page.getByRole("button",{name:"Sair",exact:true}).last().click();
 await page.waitForURL("**/auth/login",{timeout:5000});
 assert.equal(await page.evaluate(()=>localStorage.getItem("metamorphia:auth:refresh_token")),null);
 await page.goto(origin+"/planos/comprar");
 await page.getByPlaceholder("Digite sua senha").waitFor();
});

test("login mantém a sombra do cartão visível",async t=>{
 const page=await pagina(t);
 await page.goto(origin+"/auth/login");
 assert.equal(await page.locator("form").evaluate(el=>getComputedStyle(el.parentElement).overflow),"visible");
});

test("falha temporária de renovação não apaga a sessão",async t=>{
 const page=await pagina(t);
 await page.route("**/autenticar/refresh",route=>route.fulfill({status:503,json:{},headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true"}}));
 await page.route("**/autenticar/me",route=>route.fulfill({status:401,json:{},headers:{"access-control-allow-origin":origin}}));
 await page.addInitScript(()=>{
  localStorage.setItem("metamorphia:auth:token","local");
  localStorage.setItem("metamorphia:auth:refresh_token","persistir");
 });
 const renovacao=page.waitForResponse(r=>r.url().endsWith("/autenticar/refresh")&&r.request().method()==="POST",{timeout:5000});
 await page.goto(origin+"/auth/login");
 await (await renovacao).finished();
 await page.getByPlaceholder("Digite sua senha").waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem("metamorphia:auth:refresh_token")),"persistir");
});

test("nova janela restaura sessão salva e volta ao painel sem senha",async t=>{
 const original=await pagina(t);
 await original.goto(origin+"/auth/login");
 await original.evaluate(()=>localStorage.setItem("metamorphia:auth:refresh_token","valido"));
 const storageState=await original.context().storageState();
 await original.close();
 const janela=await browser.newPage({storageState,serviceWorkers:"block"});
 t.after(()=>janela.close());
 await janela.route("**/*",route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin)return route.continue();
   const json=url.pathname==="/autenticar/refresh"?{access_token:"novo",refresh_token:"rotacionado"}:
     url.pathname==="/autenticar/me"?{id_usuario:3,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true}:[];
   return route.fulfill({json,headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true"}});
 });
 await janela.goto(origin+"/");
 await janela.waitForURL("**/alunos",{timeout:5000});
 assert.equal(await janela.evaluate(()=>localStorage.getItem("metamorphia:auth:refresh_token")),"rotacionado");
});

test("Comprar na home abre o login diretamente e preserva o plano no cadastro",async t=>{
 const page=await pagina(t);
 await page.goto(origin+"/");
 const comprar=page.getByRole("link",{name:"Comprar",exact:true}).first();
 assert.equal(await comprar.getAttribute("href"),"/auth/login?plano=pro");
 await comprar.click();
 await page.getByText("Cadastre-se",{exact:true}).click();
 await page.waitForURL("**/auth/cadastro?plano=pro",{timeout:4000});
 assert.equal(await page.locator('a[href="/auth/login?plano=pro"]').count(),1);
});

test("Institucional volta à compra depois do login",async t=>{
 const page=await pagina(t,{
  "/autenticar/login":{access_token:"sessao",refresh_token:"renovar"},
  "/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"normal",tutorial_visto:true}
 });
 await page.goto(origin+"/");
 await page.getByText("Sou escola",{exact:true}).first().click();
 await page.getByText("Continuar",{exact:true}).click();
 await page.getByPlaceholder("Digite seu telefone ou e-mail").fill("docente@example.org");
 await page.getByPlaceholder("Digite sua senha").fill("Ficticia!123");
 await page.getByRole("button",{name:"Entrar",exact:true}).click();
 await page.getByRole("button",{name:/6 meses/}).waitFor();
 assert.equal(new URL(page.url()).pathname,"/planos/institucional");
});

test("disciplina usa o menu do site e fica bloqueada durante o registro",async t=>{
 const page=await painel(t);
 await page.route("**/turma",route=>route.fulfill({headers:{"access-control-allow-origin":origin},json:[
  {id_turma:1,nome_turma:"3º A",id_escola:1,disciplinas:["Matemática","Geografia"]}
 ]}));
 await page.reload();
 const botao=name=>page.getByRole("button",{name,exact:true});
 await botao("Disciplina: Matemática").click({timeout:5000});
 await botao("Geografia").click();
 await botao("Novo registro").click();
 assert.ok(await botao("Disciplina: Geografia").isDisabled());
 await botao("Cancelar").click();
 assert.ok(await botao("Disciplina: Geografia").isEnabled());
});

test("chat mantém a orientação legível no celular", async t=>{
 const page=await painel(t);
 await page.setViewportSize({width:390,height:844});
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",route=>route.fulfill({json:{conversa_id:"teste",resposta:`Eu começaria separando a explicação da jogada. Pelo que você descreveu, talvez a dificuldade esteja em acompanhar a fala e mover a peça ao mesmo tempo. Vale conferir isso antes de concluir que ele ainda não sabe contar.

**Faça uma rodada junto com ele.** Mostre três pontos no dado e avance três casas devagar, tocando em cada uma. Depois, devolva a peça, deixe o dado à vista e diga apenas “Agora é sua vez”. Dê tempo para ele tentar.

**Observe se ele avança uma casa por ponto.** Se conseguir com menos fala, mantenha a pista visual e reduza a ajuda aos poucos. Se ainda pular casas, experimente duas tampinhas. A cada casa, ele afasta uma tampinha. Assim, consegue ver quantos movimentos faltam.

1️⃣ Conte 1️⃣ → 2️⃣.
2️⃣ Aguarde. 🎯`},headers:{"access-control-allow-origin":origin}}));
 await page.route("**/conversas/recentes**",route=>route.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}],headers:{"access-control-allow-origin":origin}}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByText("Estudante QA",{exact:true}).first().waitFor({state:"attached",timeout:4000});
 const input=page.getByRole("textbox").last();
 await input.fill("Como adapto o jogo de contagem? Ele se perde quando precisa ouvir as regras e mover a peça ao mesmo tempo.");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await page.getByText(/consegue ver quantos movimentos faltam/).waitFor({timeout:9000});
 const trecho=page.getByText("Faça uma rodada junto com ele.",{exact:true});
 await trecho.waitFor({timeout:9000});
 const bolha=trecho.locator("../../..");
 await bolha.locator("ol").waitFor({timeout:3000});
 assert.equal(await bolha.locator("p").count(),3);
 assert.equal(await bolha.locator("li").count(),2);
 assert.equal(await bolha.locator("li").first().innerText(),"Conte 1 → 2.");
 assert.equal(await bolha.locator("li").last().innerText(),"Aguarde.");
 assert.equal(await bolha.locator("ol").evaluate(el=>getComputedStyle(el).rowGap),"12px");
 assert.equal(await bolha.locator("ol").evaluate(el=>getComputedStyle(el.parentElement).rowGap),"16px");
 assert.ok(await bolha.evaluate(el=>el.scrollWidth<=el.clientWidth && getComputedStyle(el).borderTopLeftRadius==="36px"));
});

test("QoL busca aluno sem acentos", async t=>{
 const page=await painel(t);
 await page.route("**/Alunos",route=>route.fulfill({json:[{id_aluno:7,id_turma:1,nome_aluno:"João Miguel"}]}));
 await page.goto(origin+"/alunos");
 await page.getByText("João Miguel").first().waitFor();
 const campo=page.getByPlaceholder("Procurar alunos...");
 await campo.fill("xxxx");
 await page.getByText("Tente outro termo de busca.").waitFor();
 await campo.fill("joao");
 assert.equal(await campo.inputValue(),"joao");
 await page.getByText("Tente outro termo de busca.").waitFor({state:"hidden",timeout:800});
 await page.getByText("João Miguel").first().waitFor({timeout:1200});
 assert.ok(await page.getByText("João Miguel").first().isVisible());
});

test("QoL download respeita a matéria escolhida",async t=>{
 const page=await painel(t,{peis_por_disciplina:{total:1,concluidos:1,todos_concluidos:true,disciplinas:[{disciplina:"Matemática",status:"concluido"}]}});
 await page.route("**/{AI/pei/aluno/7,alunos/7/pei}",r=>r.fulfill({json:[{pei_id:"outro"},{pei_id:"certo",disciplina:"Matemática"}]}));
 await page.route("**/*/docx",r=>r.fulfill({body:"teste"}));
 await page.getByRole("button",{name:"PEI",exact:true}).first().click();
 await page.getByText("Baixar",{exact:true}).first().click();
 const req=page.waitForRequest("**/*/docx");
 await page.getByRole("menuitem",{name:"Matemática"}).click();
 assert.match((await req).url(),/\/certo\/docx$/);
});

test("QoL chat recupera texto quando a IA falha",async t=>{
 const page=await painel(t);
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",r=>r.fulfill({status:503,json:{detail:"Serviço indisponível"}}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 const input=page.getByRole("textbox").last();
 const texto="Como trabalhar contagem na turma?";
 await input.fill(texto);
 const resposta=page.waitForResponse("**/{AI/chat/aluno/7,alunos/7/chat}");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await resposta;
 await page.waitForFunction(el=>!el.disabled,await input.elementHandle());
 assert.equal(await input.inputValue(),texto);
});

async function abrirPei(page){
 await page.goto(origin+"/chat?alunoId=7&gerarPei=true");
 await page.getByText("Criar agora",{exact:true}).click();
 await page.getByText("Selecione o bimestre",{exact:true}).click();
 await page.getByText("1º Bimestre",{exact:true}).first().click();
 await page.getByRole("button",{name:"Avancar",exact:true}).click();
}
test("QoL rascunho do PEI volta após recarregar",async t=>{
 const page=await painel(t);
 let salvo=null;
 await page.route("**/Alunos/7/rascunho-pei?*",r=>{
   if(r.request().method()==="PUT") salvo={...r.request().postDataJSON(),versao:1};
   return r.fulfill({body:JSON.stringify(salvo),contentType:"application/json"});
 });
 await page.route("**/{AI/pei/aluno/7/inicial,alunos/7/pei/inicial}",r=>r.fulfill({json:{perguntas:[{numero:1,pergunta_geral:"Contagem",subperguntas:[{id_subpergunta:"q1",pergunta:"Como conta?",opcoes:["Usa blocos"]}]}]}}));
 await abrirPei(page);
 const campo=page.getByRole("textbox").last();
 await campo.fill("Conta com blocos de madeira");
 await page.waitForResponse(r=>r.url().includes("rascunho-pei")&&r.request().method()==="PUT",{timeout:2300});
 await abrirPei(page);
 await page.getByText("Como conta?",{exact:false}).first().waitFor();
 assert.equal(await campo.inputValue(),"Conta com blocos de madeira");
});

test("QoL preserva a descrição quando a gravação falha",async t=>{
 const page=await painel(t);
 await page.route("**/Alunos",r=>r.fulfill({json:[{id_aluno:7,id_turma:1,nome_aluno:"Estudante QA"}]}));
 await page.route("**/Alunos/7/descricao",r=>r.fulfill({status:503,json:{}}));
 await abrirPei(page);
 const campo=page.getByPlaceholder("Digite sua resposta aqui");
 await campo.fill("Usa blocos de madeira");
 await page.getByRole("button",{name:"Enviar resposta"}).click();
 await page.getByText("Não foi possível salvar. Confira a conexão e tente novamente.").waitFor({timeout:2000});
 assert.equal(await campo.inputValue(),"Usa blocos de madeira");
});

test("QoL não confirma o salvamento após conflito entre abas", async t=>{
 const page=await painel(t);
 await page.route("**/Alunos/7/rascunho-pei?*",r=>r.request().method()==="PUT"
   ? r.fulfill({status:409,json:{detail:"Versão diferente"}})
   : r.fulfill({json:{versao:1,conteudo:{questions:[{id:"q",order:1,text:"Como conta?",options:[],selectionMode:"single",hasNext:false}],respostas:{},currentIndex:0}}}));
 await abrirPei(page);
 const campo=page.getByRole("textbox").last();
 await campo.fill("Observação nova");
 await page.getByRole("button",{name:"Fechar painel"}).click();
 await page.getByText(/Se sair, você perderá/).waitFor();
 await page.getByRole("button",{name:"Continuar",exact:true}).click();
 assert.equal(await campo.inputValue(),"Observação nova");
});

test("QoL ações da IA copiam e repetem só o último pedido",async t=>{
 const page=await painel(t);
 await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async texto=>window.copia=texto}}));
 const pedidos=[];
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",route=>{
   pedidos.push(route.request().postDataJSON().mensagem);
   return route.fulfill({json:{conversa_id:"teste",resposta:pedidos.length===1?"Conte **três** blocos.":"Separe três lápis."}});
 });
 await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}]}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByRole("textbox").last().fill("Como trabalhar a contagem?");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await page.getByRole("button",{name:"Copiar",exact:true}).click({timeout:3500});
 assert.equal(await page.evaluate(()=>window.copia),"Conte **três** blocos.");
 await page.getByRole("button",{name:"Gerar novamente"}).click();
 await page.getByText("Separe três lápis.").waitFor();
 assert.deepEqual(pedidos,["Como trabalhar a contagem?","Como trabalhar a contagem?"]);
 assert.equal(await page.getByRole("button",{name:"Gerar novamente"}).count(),1);
 assert.ok(await page.getByText("três",{exact:true}).first().isVisible());
});

test("QoL respeita movimento reduzido ao mostrar a resposta",async t=>{
 const page=await painel(t);
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.addInitScript(()=>{
   window.movimentos=[];
   const original=Element.prototype.scrollIntoView;
   Element.prototype.scrollIntoView=function(opcoes){
     if(opcoes?.behavior==="smooth") window.movimentos.push("suave");
     original.call(this,opcoes);
   };
 });
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",r=>r.fulfill({json:{conversa_id:"teste",resposta:"Observe como conta os blocos."}}));
 await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}]}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByRole("textbox").last().fill("Como trabalhar contagem?");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await page.getByRole("button",{name:"Gerar novamente"}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.movimentos),[]);
});

test("Rotina conserva busca ao voltar à lista de alunos",async t=>{
 const page=await painel(t);
 await page.goto(origin+"/alunos");
 const campo=page.getByPlaceholder("Procurar alunos...");
 await campo.fill("Estudante");
 await page.locator('a[href*="/dashboardAluno?id=7"]').last().click();
 await page.waitForURL("**/dashboardAluno?id=7");
 await page.goBack();
 assert.equal(await campo.inputValue(),"Estudante");
});

// Ative NEXT_PUBLIC_PREVIA_ROTINA=1 tanto no build quanto ao executar estes testes.
const testePrevia = process.env.NEXT_PUBLIC_PREVIA_ROTINA === "1" ? test : test.skip;
testePrevia("Rotina baixa a versão escolhida no histórico",async t=>{
 const page=await painel(t);
 await page.route("**/{AI/pei/aluno/7,alunos/7/pei}",r=>r.fulfill({json:[
 {pei_id:"novo",data:"2026-05-01T12:00:00Z",disciplina:"Matemática",bimestre:2},
 {pei_id:"antigo",data:"2026-03-12T12:00:00Z",disciplina:"Matemática",bimestre:1}]}));
 await page.route("**/*/docx",r=>r.fulfill({body:"teste"}));
 await page.getByRole("button",{name:"PEI",exact:true}).first().click();
 await page.getByRole("menuitem",{name:"Histórico"}).click();
 const dialog=page.getByRole("dialog");
 await page.setViewportSize({width:360,height:740});
 assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
 await dialog.getByText(/12\/03\/2026/).waitFor();
 const arquivo=page.waitForEvent("download");
 await dialog.getByRole("button",{name:"Baixar"}).last().click();
 assert.match((await arquivo).suggestedFilename(),/antigo/);
});

testePrevia("Rotina entrega PEI após navegar sem mudar de página",async t=>{
 const page=await painel(t);
 await page.route("**/Alunos/7/rascunho-pei?*",r=>r.fulfill({json:{versao:1,conteudo:{questions:[{id:"q",order:1,text:"Como conta?",options:[],selectionMode:"single",hasNext:false}],respostas:{q:{questionId:"q",freeText:"Usa blocos",selectedOptionIds:[]}},currentIndex:0}}}));
 let liberar;
 const espera=new Promise(resolve=>{liberar=resolve});
 await page.route("**/{AI/pei/aluno/7,alunos/7/pei}",async r=>{
   await espera;
   await r.fulfill({json:{pei_id:"p1",arquivo_nome:"teste.docx",documento_docx_base64:"dGVzdGU="}});
 });
 await abrirPei(page);
 await page.getByRole("button",{name:"Próxima pergunta"}).click();
 await page.getByRole("button",{name:"Sim",exact:true}).click();
 try {
   await page.getByText(/Você pode navegar/).waitFor({timeout:2500});
   await page.locator('a[href="/alunos"]').first().evaluate(el=>el.click());
   await page.waitForURL("**/alunos");
 } finally { liberar(); }
 await page.getByText(/PEI pronto/).waitFor();
 assert.equal(new URL(page.url()).pathname,"/alunos");
});

testePrevia("Rotina salva resposta e remove da lista de favoritos", async t=>{
 const page=await painel(t);
 let itens=[];
 await page.route("**/Alunos/rotina/favoritos**",r=>{
   if(r.request().method()==="PUT") itens=[{...r.request().postDataJSON(),id:24}];
   if(r.request().method()==="DELETE") itens=[];
   return r.fulfill({json:itens});
 });
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",r=>r.fulfill({json:{conversa_id:"teste",resposta:"Separe cinco blocos."}}));
 await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}]}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByRole("textbox").last().fill("Como trabalhar contagem?");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await page.getByRole("button",{name:"Favoritar",exact:true}).click();
 await page.getByText("Favoritada",{exact:true}).waitFor();
 await page.goto(origin+"/alunos");
 await page.getByRole("button",{name:"Favoritos"}).click();
 await page.setViewportSize({width:360,height:740});
 assert.ok(await page.getByRole("dialog").evaluate(el=>el.scrollWidth<=el.clientWidth));
 await page.getByRole("dialog").getByText("Separe cinco blocos.").waitFor();
 await page.getByRole("button",{name:"Remover dos favoritos"}).click();
 await page.getByText("Nenhuma resposta favorita.").waitFor();
 assert.deepEqual(itens,[]);
});

testePrevia("Rotina distingue PEI em andamento e observação feita",async t=>{
 const page=await painel(t);
 await page.route("**/Alunos/rotina/pendencias?*",r=>r.fulfill({json:[{id_aluno:7,concluidas:[],rascunhos:["matematica"],observadas:["matematica"]}]}));
 await page.goto(origin+"/alunos");
 await page.getByRole("button",{name:"Pendências"}).click();
 const painelRotina=page.getByRole("dialog");
 await page.setViewportSize({width:360,height:740});
 await painelRotina.waitFor();
 assert.ok(await painelRotina.evaluate(el=>el.scrollWidth<=el.clientWidth));
 await painelRotina.getByText(/Rascunho salvo/).waitFor();
 await painelRotina.getByRole("button",{name:/Sem observação/}).click();
 await painelRotina.getByText("Nenhuma pendência neste filtro.").waitFor();
 await painelRotina.getByRole("button",{name:/PEIs pendentes/}).click();
 await painelRotina.getByRole("link",{name:"Continuar"}).click();
 await page.waitForURL("**/chat?**");
 assert.equal(new URL(page.url()).searchParams.get("disciplina"),"matematica");
 await page.getByRole("button",{name:"Avancar",exact:true}).waitFor();
});

async function perguntasTeste(t){
 const page=await painel(t);
 await page.route("**/Alunos/7/rascunho-pei?*",r=>r.fulfill({json:{versao:1,conteudo:{questions:[{id:"q",order:1,text:"Como conta?",options:[],selectionMode:"single",hasNext:false}],respostas:{q:{questionId:"q",freeText:"Usa blocos",selectedOptionIds:[]}},currentIndex:0}}}));
 await abrirPei(page);
 await page.getByText("Como conta?",{exact:true}).waitFor();
 return page;
}
test("Correção clipe só aparece quando o envio aceita anexos",async t=>{
 const page=await perguntasTeste(t);
 assert.equal(await page.getByRole("button",{name:"Anexar arquivo ou imagem"}).count(),0);
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByRole("button",{name:"Anexar arquivo ou imagem"}).waitFor();
});

test("Correção download parcial identifica as disciplinas sem arquivo",async t=>{
 const page=await painel(t,{peis_por_disciplina:{total:2,concluidos:2,todos_concluidos:true,disciplinas:[{disciplina:"Matemática",status:"concluido"},{disciplina:"Ciências",status:"concluido"}]}});
 let listas=0;
 await page.route("**/{AI/pei/aluno/7,alunos/7/pei}",r=>{listas++;return r.fulfill({json:[{pei_id:"mat",disciplina:"Matemática"},{pei_id:"cie",disciplina:"Ciências"}]})});
 await page.route("**/*/docx",r=>r.fulfill({status:r.request().url().includes("/cie/")?404:200,body:"teste"}));
 await page.getByRole("button",{name:"PEI",exact:true}).first().click();
 await page.getByText("Baixar",{exact:true}).first().click();
 await page.getByRole("menuitem",{name:"Baixar tudo"}).click();
 await page.getByText("Downloads iniciados para Matemática. Falha em Ciências.").waitFor({timeout:2600});
 assert.equal(listas,1);
});

test("Correção Atividade ordena alunos e turmas pelo registro mais recente",async t=>{
 const page=await painel(t);
 await page.route("**/Alunos",r=>r.fulfill({json:[{id_aluno:7,id_turma:1,nome_aluno:"Ana QA",ultima_atividade:"2026-02-04T08:00:00Z"},{id_aluno:8,id_turma:2,nome_aluno:"Zeca QA",ultima_atividade:"2026-02-04T10:10:00Z"}]}));
 await page.route("**/turma",r=>r.fulfill({json:[{id_turma:1,nome_turma:"A",id_escola:1},{id_turma:2,nome_turma:"Z",id_escola:1}]}));
 for(const [lista,destino,id] of [["alunos","Aluno","8"],["turmas","Turma","2"]]){
   await page.goto(origin+"/"+lista);
   await page.getByText("A-Z",{exact:true}).first().click();
   await page.getByText("Atividade",{exact:true}).first().click();
   const links=await page.locator('a[href*="/dashboard'+destino+'?id="]').evaluateAll(ns=>ns.slice(-2).map(n=>n.getAttribute("href")));
   assert.equal(links[0],"/dashboard"+destino+"?id="+id);
 }
});

test("Correção Física e Educação Física usam roteiros diferentes",async t=>{
 const page=await painel(t);
 await page.route("**/turma",r=>r.fulfill({json:[{id_turma:1,nome_turma:"A",id_escola:1,disciplinas:["Física","Educação Física"]}]}));
 const req=page.waitForRequest(r=>r.url().includes("rascunho-pei"));
 await abrirPei(page);
 assert.equal(new URL((await req).url()).searchParams.get("disciplina"),"fisica");
});

test("Correção navegação imediata aguarda a resposta do PEI",async t=>{
 const page=await perguntasTeste(t);
 let ultimo="";
 await page.route("**/Alunos/7/rascunho-pei?*",async r=>{
   if (r.request().method()==="PUT") ultimo=r.request().postDataJSON().conteudo.respostas.q.freeText;
   await r.fulfill({json:{versao:2}});
 });
 await page.getByRole("textbox").last().fill("Consegue contar sozinho.");
 await page.locator('a[href="/alunos"]').first().evaluate(el=>el.click());
 await page.waitForURL("**/alunos");
 assert.equal(ultimo,"Consegue contar sozinho.");
});

test("Meta do bimestre pede confirmação sem pré-seleção e aceita pular no celular",async t=>{
 const page=await painel(t);
 const opcoes=["Atingida com apoio visual ou tátil","Atingida sem apoio","Ainda em progresso"];
 const mensagens=[];
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",r=>{
  const texto=r.request().postDataJSON().mensagem;
  mensagens.push(texto);
  const pergunta=texto.startsWith("Ele já");
  return r.fulfill({json:{conversa_id:"teste",resposta:pergunta?"Que bom!":"Entendi.",
   pergunta_meta:pergunta?{titulo:"Realizar subtrações simples com apoio visual/tátil",pergunta:"Como ele realizou as subtrações simples?",opcoes}:null}});
 });
 await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Matemática"}]}));
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 const enviar=async texto=>{
   await page.getByRole("textbox").last().fill(texto);
   await page.getByRole("button",{name:"Enviar mensagem"}).click();
 };
 for(const acao of ["confirmar","pular","digitar"]){
   await enviar("Ele já consegue realizar subtrações simples");
   const box=page.getByRole("group",{name:"Metas do bimestre"});
   await box.waitFor();
   const confirma=box.getByRole("button",{name:"Confirmar"});
   assert.ok(await confirma.isDisabled());
   const numero=box.getByText("1",{exact:true});
   assert.ok(await numero.evaluate(el=>el.offsetWidth===el.offsetHeight && parseFloat(getComputedStyle(el).borderTopLeftRadius)>=el.offsetWidth/2));
   if(acao==="confirmar"){
     await box.getByText(opcoes[0]).click();
     await confirma.click();
   }else if(acao==="pular"){
     await page.setViewportSize({width:390,height:844});
     assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth));
     await box.getByText("Pular").click();
   }else {

     const enviarTexto=page.getByRole("button",{name:"Enviar mensagem"});
     await enviarTexto.hover({trial:true});
     assert.ok(await enviarTexto.evaluate(el=>{
       const r=el.getBoundingClientRect();
       return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     }),"Enviar precisa ficar acessível no celular");
     assert.ok(await enviarTexto.evaluate(el=>{
       const r=el.getBoundingClientRect();
       return [...document.querySelectorAll("[aria-label]")].every(other=>{
         if(getComputedStyle(other).position!=="fixed") return true;
         const b=other.getBoundingClientRect();
         return b.bottom<=r.top||b.top>=r.bottom||b.left>=r.right||b.right<=r.left;
       });
     }),"O botão de enviar deve ficar visível");
     await enviar("Ele fez sozinho.");
   }
   await box.waitFor({state:"hidden"});
   await page.getByText("Entendi.",{exact:true}).last().waitFor();
 }
 assert.deepEqual(mensagens.filter((_,i)=>i%2),[opcoes[0],"Pular","Ele fez sozinho."]);
});

for(const gesto of ["clique","Escape"]){
 test("Interromper por "+gesto+" recupera o envio e permite uma nova pergunta",async t=>{
  const page=await painel(t);
  if(gesto==="Escape") await page.setViewportSize({width:390,height:844});
  let liberar;
  const espera=new Promise(resolve=>liberar=resolve);
  let chamadas=0;
  await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}]}));
  await page.route("**/{AI/chat/aluno/7,alunos/7/chat,AI/chat/aluno/7/adaptar-atividade,alunos/7/adaptar-atividade}",async r=>{
   const primeira=++chamadas===1;
   if(primeira) await espera;
   await r.fulfill({json:{conversa_id:"teste",resposta:primeira?"Resposta cancelada":"Resposta seguinte"}});
  });
  await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
  const campo=page.getByRole("textbox").last();
  const enviar=page.getByRole("button",{name:"Enviar mensagem"});
  const parar=page.getByRole("button",{name:"Interromper resposta"});
  const pergunta="Como trabalhar contagem?";
  await campo.fill(pergunta);
  if(gesto==="Escape"){
   await page.locator('input[type=file]').last().setInputFiles({name:"fichas.txt",mimeType:"text/plain",buffer:Buffer.from("Cinco fichas.")});
   await page.getByText("fichas.txt",{exact:true}).first().waitFor();
  }
  try {
   const inicio=page.waitForRequest(r=>r.method()==="POST" && (r.url().includes("/7/")||r.url().endsWith("/aluno/7")));
   await enviar.click();
   await inicio;
   await parar.waitFor({timeout:2500});
   if(gesto==="Escape") await page.keyboard.press("Escape");
   else await parar.click();
   await enviar.waitFor();
   await page.waitForFunction(el=>el.value==="Como trabalhar contagem?",await campo.elementHandle());
   if(gesto==="Escape") await page.getByText("fichas.txt",{exact:true}).first().waitFor();
   await campo.fill("Como contar com fichas?");
   await enviar.click();
   await page.getByText("Resposta seguinte",{exact:true}).waitFor();
  }finally{liberar()}
  assert.equal(await page.getByText("Resposta cancelada",{exact:true}).count(),0);
  assert.equal(chamadas,2);
 });
}

test("Mobile mantém a saudação e o cartão do aluno entre os controles", async t => {
  const page = await painel(t);
  await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
  const aluno = page.getByText("Estudante QA", {exact:true}).locator("xpath=../parent::div");
  const saudacao = page.getByText(/Bom dia, Prof/);
  await saudacao.waitFor(); await aluno.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 430, 640]) {
    await page.setViewportSize({width, height:760});
    const card = await aluno.boundingBox();
    assert.ok(card.x >= 68 && card.x + card.width <= width - 68, JSON.stringify(card));
    const texto = await saudacao.boundingBox();
    assert.ok(texto.x >= 0 && texto.x + texto.width <= width);
  }
});

test("Mobile mantém Cadastro e Login dentro do cabeçalho", async t => {
  const page = await pagina(t);
  await page.goto(origin+"/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({width, height:760});
    const header = page.locator("header");
    const barra = await header.boundingBox();
    for (const label of ["Cadastro","Login"]) {
      const botao = await header.getByText(label,{exact:true}).boundingBox();
      assert.ok(botao.x >= barra.x && botao.x + botao.width <= barra.x + barra.width);
    }
  }
});

test("PWA anuncia instalação com ícones válidos e janela própria", async t => {
  // Instalação é bloqueada em contextos anônimos. Use um perfil temporário isolado.
  const context = await chromium.launchPersistentContext("", {channel:"msedge", headless:true});
  t.after(() => context.close());
  const page = await context.newPage();
  await page.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  await page.goto(origin + "/");
  const href = await page.locator('link[rel="manifest"]').evaluateAll(tags => tags[0]?.href);
  assert.ok(href, "Falta o manifesto");
  const manifest = await (await page.request.get(href)).json();
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.sizes === size+"x"+size);
    const png = await (await page.request.get(new URL(icon.src, origin).href)).body();
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  const cdp = await page.context().newCDPSession(page);
  const {installabilityErrors} = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors, []);
});

test("Mobile ajusta o cartão ao conteúdo e permite rolar o formulário longo", async t => {
  const page = await painel(t);
  for (const [path, button, height] of [["/escolas","Criar Escola",760], ["/dashboardTurma?id=1","Novo Aluno",480]]) {
    await page.setViewportSize({width:320,height});
    await page.goto(origin+path);
    await page.getByRole("button",{name:button}).first().click();
    const save = page.getByRole("button",{name:"Salvar",exact:true}).last();
    await save.waitFor();
    const box = await save.locator("xpath=ancestor::form[1]").boundingBox();
    assert.ok(box.x >= 15 && box.height <= height-32, JSON.stringify(box));
    if (height===760) assert.ok(box.height<400);
    await save.scrollIntoViewIfNeeded();
    const pos = await save.boundingBox();
    assert.ok(pos.y >= 0 && pos.y+pos.height <= height);
  }
});

test("convite parcial informa falha de vínculo mesmo com o convite criado", async t=>{
 const page=await pagina(t,{
   "/autenticar/me":{id_usuario:1,nome_usuario:"Maria",tipo_usuario:"adm_escola",tutorial_visto:true,modo_ativo:"administrador",permissoes:{pode_acessar_painel_adm:true}},
   "/escolas":[{id_escola:1,nome_escola:"Escola Horizonte",plano:"institucional",institucional:true,papel:"adm"}],
   "/turma":[{id_turma:1,nome_turma:"3º A",id_escola:1,disciplinas:["Matemática"]}]
 });
 await page.route("**/turma/1/professores",r=>r.fulfill({status:404,json:{detail:"Professor não encontrado."},headers:{"access-control-allow-origin":origin}}));
 await page.addInitScript(()=>localStorage.setItem("metamorphia:auth:token","local"));
 await page.goto(origin+"/dashboardEscola?id=1");
 await page.getByText("Adicionar Professores",{exact:true}).click();
 await page.getByPlaceholder(/professorlegal/).fill("docente@example.org");
 await page.getByLabel(/Leciona em 3/).click();
 await page.getByRole("button",{name:"Salvar",exact:true}).click();
 await page.getByText(/Não foi possível vincular 1 de 1 turma/).waitFor();
});

test("login prepara as duas APIs sem enviar dados de autenticação", {timeout:10000}, async t=>{
 const page=await pagina(t);
 const origens=new Set();
 const chamadas=Promise.withResolvers();
 await page.route("**/health", async route=>{
   const req=route.request();
   assert.equal(req.method(),"GET");
   assert.ok(!req.headers().authorization);
   assert.equal(req.postData(),null);
   origens.add(new URL(req.url()).origin);
   if(origens.size===2) chamadas.resolve();
   await route.abort();
 });
 await page.goto(origin+"/auth/login");
 await page.getByPlaceholder("Digite sua senha").fill("teste");
 await chamadas.promise;
 assert.equal(origens.size,2);
});

test("alinha os indicadores à terceira bolinha no desktop e no celular", async t => {
  const escalas = [
    ["Autonomia nas Atividades", "Precisa de apoio", "Com pistas", "Faz sozinho"],
    ["Foco e Atenção", "Disperso", "Oscila", "Sustentado"],
    ["Regulação Emocional", "Sensível", "Em adaptação", "Estável"],
    ["Engajamento com Adaptações", "Baixo", "Moderado", "Alto"],
  ];
  const page = await painel(t, {
    indicadores_desenvolvimento: escalas.map(([titulo, escalaEsquerda, escalaCentro, escalaDireita]) =>
      ({ titulo, escalaEsquerda, escalaCentro, escalaDireita, nivel: 3 })),
  });
  await page.getByText("Com pistas", {exact:true}).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1920, 390, 320]) {
    await page.setViewportSize({width, height:960});
    for (const [titulo,, centro] of escalas) {
      const texto = await page.getByText(centro, {exact:true}).boundingBox();
      const ponto = await page.getByRole("progressbar", {name:titulo}).locator("span").nth(2).boundingBox();
      const desvio = texto.x + texto.width/2 - (ponto.x + ponto.width/2);
      assert.ok(Math.abs(desvio) < 0.5, campo(centro, width, desvio));
    }
  }
  function campo(nome, largura, delta) {
    return nome + " em " + largura + "px com desvio de " + delta + "px";
  }
});

test("Revisão no chat entrega o documento da prévia",async t=>{
 const page=await painel(t);
 const pedidos=[];
 await page.route("**/conversas/recentes**",r=>r.fulfill({json:[{conversa_id:"teste",id_aluno:7,titulo:"Contagem"}]}));
 await page.route("**/{AI/chat/aluno/7,alunos/7/chat}",async r=>{
  pedidos.push(r.request().postDataJSON().mensagem);
  await r.fulfill({json:{conversa_id:"teste",...(pedidos.length===1?
   {resposta:"**Prévia do PEI** · Matemática · 2º bimestre\n\n**Seção 4**\nVídeos ilustrados."}:
   {resposta:"Documento atualizado",arquivo_nome:"revisado.docx",documento_docx_base64:"UEsDBA=="})}});
 });
 await page.goto(origin+"/chat?alunoId=7&conversaId=teste");
 await page.getByRole("textbox").last().fill("Edite o jogo do PEI e inclua vídeos");
 await page.getByRole("button",{name:"Enviar mensagem"}).click();
 await page.getByRole("button",{name:"Gerar documento atualizado"}).click({timeout:6000});
 await page.getByText("revisado.docx",{exact:true}).first().waitFor({timeout:5000});
 assert.match(pedidos[1],/\.docx/);
});
