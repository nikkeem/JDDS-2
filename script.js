/* A Tribuna do SENAI — lógica do site (sem banco de dados: tudo fica no localStorage).

   Organização do arquivo:
   1. Dados      — contas, login, projetos e comunicados
   2. Visual     — montagem dos cartões do jornal (usado por várias páginas)
   3. Interface  — topo, avisos, modal, contadores e editor de foto
   4. Páginas    — uma função por página (index, categorias, cadastro, enviar, conta, coordenação)
*/

const SENHA_COORDENACAO = '1234';
const CH = { projetos: 'projetosSENAI', contas: 'contasSENAI', logada: 'contaLogadaSENAI', comunicados: 'comunicadosCoordSENAI' };
const PERFIS = { aluno: 'Aluno', funcionario: 'Funcionário', coordenacao: 'Coordenação' };
const CATEGORIAS = { desenvolvimento: 'Desenvolvimento de Sistemas', mecatronica: 'Mecatrônica', ti: 'TI' };
const STATUS = { pendente: 'Em análise', publicado: 'Publicado', recusado: 'Recusado' };

const $ = (id) => document.getElementById(id);


/* ========== 1. DADOS ========== */

function ler(chave, padrao) {
    try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; }
    catch (e) { return padrao; }
}
function gravar(chave, valor) { localStorage.setItem(chave, JSON.stringify(valor)); }
function esc(t) {
    return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ----- Contas ----- */
function perfilDe(conta) { return PERFIS[conta.perfil] ? conta.perfil : 'funcionario'; } // contas antigas "professor" viram funcionário
function contaLogada() { return ler(CH.logada, null); }
function sair() { localStorage.removeItem(CH.logada); window.location.href = 'index.html'; }

function cadastrar(d) {
    const nome = (d.nome || '').trim(), email = (d.email || '').trim().toLowerCase();
    if (nome.length < 3) return { ok: false, erro: 'Informe seu nome completo.' };
    if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, erro: 'Informe um e-mail válido.' };
    if (!PERFIS[d.perfil]) return { ok: false, erro: 'Escolha aluno, funcionário ou coordenação.' };
    if ((d.senha || '').length < 6) return { ok: false, erro: 'A senha precisa ter pelo menos 6 caracteres.' };
    if (d.perfil === 'coordenacao' && d.senhaCoord !== SENHA_COORDENACAO) return { ok: false, erro: 'Senha da coordenação incorreta.' };
    const contas = ler(CH.contas, []);
    if (contas.some((c) => c.email === email)) return { ok: false, erro: 'Este e-mail já está cadastrado. Use a aba Entrar.' };
    const conta = { nome, email, senha: d.senha, perfil: d.perfil, vinculo: (d.vinculo || '').trim() };
    gravar(CH.contas, [...contas, conta]);
    gravar(CH.logada, conta);
    return { ok: true, conta };
}
function entrar(email, senha) {
    email = (email || '').trim().toLowerCase();
    const conta = ler(CH.contas, []).find((c) => c.email === email && c.senha === senha);
    if (!conta) return { ok: false, erro: 'E-mail ou senha incorretos.' };
    gravar(CH.logada, conta);
    return { ok: true, conta };
}
/* Redireciona para o cadastro se não houver login (ou se o perfil não for permitido). */
function exigirLogin(perfis) {
    const c = contaLogada();
    if (c && (!perfis || perfis.includes(perfilDe(c)))) return true;
    const aviso = c ? 'coordenacao' : 'login';
    const atual = window.location.pathname.split('/').pop() || 'index.html';
    window.location.replace(`cadastro.html?aviso=${aviso}&next=${encodeURIComponent(atual)}`);
    return false;
}
function nomesDeProfessores() {
    return ler(CH.contas, []).filter((c) => perfilDe(c) !== 'aluno').map((c) => c.nome);
}

/* ----- Projetos ----- */
function lerProjetos() {
    let mudou = false;
    const lista = ler(CH.projetos, []).map((p, i) => {
        if (!p.id) { p.id = 'antigo-' + i; mudou = true; }
        if (!p.status) { p.status = 'publicado'; mudou = true; } // projetos de versões anteriores já estavam no mural
        return p;
    });
    if (mudou) gravar(CH.projetos, lista);
    return lista;
}
function listarPorStatus(status) { return lerProjetos().filter((p) => p.status === status); }

function enviarProjeto(d) {
    const conta = contaLogada();
    if (!conta) throw new Error('É preciso estar cadastrado para enviar um projeto.');
    const perfil = perfilDe(conta);
    const professor = (d.professor || '').trim();
    if (perfil === 'aluno' && professor.length < 5) throw new Error('Informe o professor que autorizou ou ajudou na publicação.');
    const projeto = {
        id: Date.now() + '-' + Math.floor(Math.random() * 1000),
        titulo: d.titulo, autores: d.autores, subinfo: d.subinfo || '', descricao: d.descricao,
        categoria: CATEGORIAS[d.categoria] ? d.categoria : 'desenvolvimento',
        imagem: d.imagem || null,
        professor,
        autorEmail: conta.email, autorNome: conta.nome, perfil,
        status: perfil === 'coordenacao' ? 'publicado' : 'pendente', // a coordenação publica direto
        data: new Date().toLocaleDateString('pt-BR')
    };
    gravar(CH.projetos, [...lerProjetos(), projeto]);
    return projeto;
}
function definirStatus(id, status) {
    const lista = lerProjetos();
    const p = lista.find((x) => x.id === id);
    if (p) { p.status = status; gravar(CH.projetos, lista); }
}
function removerProjeto(id) { gravar(CH.projetos, lerProjetos().filter((p) => p.id !== id)); }

/* ----- Comunicados da coordenação ----- */
function comunicados() {
    return ler(CH.comunicados, [
        { id: 1, titulo: 'Inscrições abertas', texto: 'Envie seu projeto pela aba "Enviar Projeto". A coordenação analisa antes de publicar.' }
    ]);
}
function publicarComunicado(titulo, texto) {
    gravar(CH.comunicados, [...comunicados(), { id: Date.now(), titulo, texto, data: new Date().toLocaleDateString('pt-BR') }]);
}
function removerComunicado(id) { gravar(CH.comunicados, comunicados().filter((c) => String(c.id) !== String(id))); }

function embaralhar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}


/* ========== 2. VISUAL DO JORNAL ========== */

const VARIANTES = ['var-subcolunas', 'var-tabloide', 'var-lateral', 'var-vermelha'];
const ROTULOS = {
    aluno: { texto: 'PROJETO ESTUDANTIL', prefixo: 'Autores:' },
    funcionario: { texto: 'INICIATIVA DE FUNCIONÁRIO', prefixo: 'Colaborador(es):' },
    coordenacao: { texto: 'PROJETO DA COORDENAÇÃO', prefixo: 'Responsável:' }
};
const LEGENDA_FOTO = 'Registro enviado para a redação.';

function resumir(texto, max) {
    const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
    if (limpo.length <= max) return limpo;
    const corte = limpo.slice(0, max), espaco = corte.lastIndexOf(' ');
    return (espaco > max * 0.6 ? corte.slice(0, espaco) : corte) + '...';
}
/* Divide o texto ao meio (no espaço mais próximo) para as variantes com citação ou duas colunas. */
function dividirTexto(texto) {
    const t = (texto || '').trim();
    if (t.length < 150) return [t, ''];
    const meio = Math.floor(t.length / 2);
    let p = t.indexOf(' ', meio);
    if (p === -1) p = t.lastIndexOf(' ', meio);
    return p === -1 ? [t.slice(0, meio), t.slice(meio)] : [t.slice(0, p), t.slice(p + 1)];
}
/* Prepara (e protege contra HTML) os textos que aparecem em cada matéria. */
function dadosArtigo(p) {
    const cat = ROTULOS[p.perfil] || ROTULOS.aluno;
    const autores = esc(resumir(p.autores, 60)), sub = esc(resumir(p.subinfo || CATEGORIAS[p.categoria] || '', 95));
    const professor = p.professor ? `<br>Professor responsável: ${esc(resumir(p.professor, 60))}` : '';
    return {
        cat, perfil: ROTULOS[p.perfil] ? p.perfil : 'aluno',
        titulo: esc(resumir(p.titulo, 65)), desc: esc(resumir(p.descricao, 420)),
        meta: `${cat.prefixo} ${autores} • ${sub}${professor}`
    };
}
function foto(p, titulo, legenda = LEGENDA_FOTO) {
    return p.imagem ? `<div class="foto-projeto"><img src="${esc(p.imagem)}" alt="${titulo}"><div class="legenda">${legenda}</div></div>` : '';
}
function tag(d) { return `<span class="tag-categoria ${d.perfil}">${d.cat.texto}</span>`; }

function artigoColuna(p, variante, extra = '') {
    const d = dadosArtigo(p), [parte1, parte2] = dividirTexto(d.desc), imagem = foto(p, d.titulo);
    const cabecalho = variante === 'var-tabloide'
        ? `<div class="cabecalho-invertido">${tag(d)}<h2>${d.titulo}</h2></div>`
        : `${tag(d)}<h2>${d.titulo}</h2>`;
    let corpo = `${imagem}<p class="paragrafo-jornal">${d.desc}</p>`;
    if (variante === 'var-subcolunas') corpo = `${imagem}<div class="texto-subcolunas"><p class="capitular-jornal">${d.desc}</p></div>`;
    if (variante === 'var-lateral') corpo = p.imagem
        ? `<div class="miolo-lateral-foto">${imagem}<p class="paragrafo-jornal">${d.desc}</p></div>`
        : `<div class="citacao-destaque">“${parte1}”</div>${parte2 ? `<p class="paragrafo-jornal">${parte2}</p>` : ''}`;
    return `<div class="celula-coluna"><article class="artigo-jornal ${variante}">${cabecalho}
        <div class="meta-autor">${d.meta}</div>${corpo}
        <div class="rodape-card-jornal"><span>A Tribuna do SENAI</span><span>${esc(p.data || 'Edição 2026')}</span></div>${extra}</article></div>`;
}
/* Mural da capa: duas colunas independentes, como num jornal antigo. Cada matéria (ordem e estilo sorteados)
   entra na coluna que estiver mais curta no momento, medindo a altura real; assim textos curtos, longos,
   com ou sem foto se encaixam sem buracos. Como o sorteio pode deixar o fim desigual, tenta algumas ordens
   e fica com a mais equilibrada. */
function preencherMosaico(el, lista) {
    el.className = 'mosaico';
    let melhor = null, menorDiferenca = Infinity;
    for (let tentativa = 0; tentativa < 8 && menorDiferenca > 60; tentativa++) {
        el.innerHTML = '<div class="coluna-mosaico"></div><div class="coluna-mosaico"></div>';
        const [esquerda, direita] = el.children, estilos = embaralhar(VARIANTES);
        embaralhar(lista).forEach((p, i) => {
            const menor = esquerda.offsetHeight <= direita.offsetHeight ? esquerda : direita;
            menor.insertAdjacentHTML('beforeend', artigoColuna(p, estilos[i % estilos.length]));
        });
        const diferenca = Math.abs(esquerda.offsetHeight - direita.offsetHeight);
        if (diferenca < menorDiferenca) { menorDiferenca = diferenca; melhor = el.innerHTML; }
    }
    el.innerHTML = melhor;
}
/* Grade simples de 2 colunas (categorias, conta e painel da coordenação). */
function grade(lista, extraDe) {
    return `<div class="grade-artigos">${lista.map((p, i) => artigoColuna(p, VARIANTES[i % 4], extraDe ? extraDe(p) : '')).join('')}</div>`;
}
function faixa(titulo, selo, acoes = '') {
    return `<div class="faixa-comunidade"><h3>${titulo}</h3><div class="acoes-edicao-extra">${acoes}${selo !== undefined ? `<span class="selo-contagem">${selo}</span>` : ''}</div></div>`;
}


/* ========== 3. INTERFACE COMUM ========== */

function montarTopo() {
    const el = $('topo');
    if (!el) return;
    const pagina = document.body.dataset.pagina, subtitulo = document.body.dataset.sub || '';
    const c = contaLogada();
    const acoes = c
        ? `<span>Olá, ${esc(c.nome.split(' ')[0])} (${PERFIS[perfilDe(c)]})</span>
           ${perfilDe(c) === 'coordenacao' ? '<a href="coordenacao.html">Painel</a>' : ''}
           <a href="conta.html">Minha Conta</a><a href="#" id="btnSair">Sair</a>`
        : '<a href="cadastro.html">Cadastro / Entrar</a>';
    const link = (arquivo, id, texto) => `<a href="${arquivo}" class="${pagina === id ? 'ativo' : ''}">${texto}</a>`;
    el.innerHTML = `
        <div class="intro"><span class="date">Edição Especial • 2026 • Desde 2026</span><div class="acoes">${acoes}</div></div>
        <div class="header"><div class="title"><span class="word left">A TRIBUNA</span>
            <div class="square"><img src="JDDS.jpeg" alt="Logo SENAI"></div><span class="word right">DO SENAI</span></div></div>
        <div class="subtitulo-jornal">${esc(subtitulo)}</div>
        <nav>${link('index.html', 'index', 'Capa do Dia')}${link('enviar.html', 'enviar', 'Enviar Projeto')}${link('sobre.html', 'sobre', 'Sobre o Jornal')}${link('categorias.html', 'categorias', 'Categorias')}</nav>`;
    const sairBtn = $('btnSair');
    if (sairBtn) sairBtn.onclick = (e) => { e.preventDefault(); sair(); };
}

function mostrarModal(titulo, texto, rotulo, destino) {
    const m = document.createElement('div');
    m.className = 'modal-overlay';
    m.innerHTML = `<div class="modal-content"><h3>${esc(titulo)}</h3><p>${esc(texto)}</p><button class="modal-btn">${esc(rotulo)}</button></div>`;
    m.querySelector('button').onclick = () => { window.location.href = destino; };
    document.body.appendChild(m);
}
/* Mostra o aviso de erro do formulário; se o campo for informado, destaca e coloca o cursor nele. */
function mostrarAlerta(msg, campo) {
    const a = $('alerta');
    a.textContent = msg;
    a.style.display = 'block';
    a.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (campo) {
        campo.classList.add('campo-erro');
        campo.addEventListener('input', () => campo.classList.remove('campo-erro'), { once: true });
        campo.focus({ preventScroll: true });
    }
}
function atualizarContador(campo, contador, min, max) {
    const tam = campo.value.replace(/\s+/g, ' ').trim().length;
    contador.innerHTML = `<span>Mínimo ${min} • máximo ${max}</span><span>${tam} / ${max}</span>`;
    contador.classList.toggle('invalido', tam > 0 && tam < min);
    contador.classList.toggle('valido', tam >= min && tam <= max);
}
function ativarParallaxFotos() {
    document.querySelectorAll('.news-img').forEach((bg) => {
        bg.addEventListener('mousemove', (e) => { bg.style.backgroundPositionX = `calc(50% + ${e.offsetX * -1 / 25}px)`; });
        bg.addEventListener('mouseleave', () => { bg.style.backgroundPositionX = 'center'; });
    });
}
/* Desenha os comunicados (mais recentes primeiro). Na coordenação, cada um ganha o botão Remover. */
function listaComunicados(id, comRemover) {
    const el = $(id), lista = comunicados().slice().reverse();
    el.innerHTML = lista.length
        ? lista.map((c) => `<div class="aviso"><strong>${esc(c.titulo)}</strong>${c.data ? `<span class="aviso-data">${esc(c.data)}</span>` : ''}
            <p>${esc(c.texto)}</p>${comRemover ? `<button class="btn-mini" data-rem="${c.id}">Remover</button>` : ''}</div>`).join('')
        : '<p class="vazio-msg">Nenhum comunicado.</p>';
    el.querySelectorAll('[data-rem]').forEach((b) => b.onclick = () => { removerComunicado(b.dataset.rem); listaComunicados(id, true); });
}

/* ----- Editor da foto do projeto -----
   Mostra uma foto de exemplo no formato final (2:1). O aluno escolhe a própria foto e ajusta
   o enquadramento (zoom + arrastar). O que aparece na moldura é exatamente o que será salvo. */
function criarEditorFoto() {
    const tela = $('fotoTela'), zoom = $('fotoZoom'), arquivo = $('foto');
    const exemplo = new Image();
    const estado = { img: exemplo, cx: 0.5, cy: 0.5, propria: false }; // cx/cy: centro do recorte (0 a 1)

    /* Calcula o recorte da imagem para uma moldura w x h, sem deixar sobrar borda. */
    function recorte(w, h) {
        const iw = estado.img.naturalWidth, ih = estado.img.naturalHeight;
        const escala = Math.max(w / iw, h / ih) * zoom.value;
        const vw = w / escala, vh = h / escala;
        estado.cx = Math.min(Math.max(estado.cx, vw / 2 / iw), 1 - vw / 2 / iw);
        estado.cy = Math.min(Math.max(estado.cy, vh / 2 / ih), 1 - vh / 2 / ih);
        return { escala, iw, ih, vw, vh, sx: estado.cx * iw - vw / 2, sy: estado.cy * ih - vh / 2 };
    }
    function pintar(canvas) {
        if (!estado.img.naturalWidth) return;
        const r = recorte(canvas.width, canvas.height);
        canvas.getContext('2d').drawImage(estado.img, r.sx, r.sy, r.vw, r.vh, 0, 0, canvas.width, canvas.height);
    }
    function desenhar() {
        pintar(tela);
        $('fotoSelo').hidden = estado.propria;
        $('fotoRemover').hidden = !estado.propria;
        $('fotoDica').textContent = estado.propria
            ? 'Arraste a foto (ou use as setas do teclado) e ajuste o zoom até ficar bom. O jornal mostra exatamente este enquadramento.'
            : 'Este é um exemplo de como a foto aparece no jornal. Escolha a sua foto e ajuste o enquadramento.';
    }
    function centralizar() { estado.cx = estado.cy = 0.5; zoom.value = 1; desenhar(); }
    function mover(dx, dy) { // dx e dy em pixels da tela
        const k = tela.width / tela.getBoundingClientRect().width, r = recorte(tela.width, tela.height);
        estado.cx -= (dx * k) / r.escala / r.iw;
        estado.cy -= (dy * k) / r.escala / r.ih;
        desenhar();
    }

    exemplo.onload = desenhar;
    exemplo.src = 'exemplo-projeto.svg';
    zoom.oninput = desenhar;
    $('fotoCentralizar').onclick = centralizar;
    $('fotoRemover').onclick = () => { estado.img = exemplo; estado.propria = false; arquivo.value = ''; centralizar(); };

    arquivo.onchange = () => {
        if (!arquivo.files[0]) return;
        const leitor = new FileReader();
        leitor.onload = () => {
            const img = new Image();
            img.onload = () => { estado.img = img; estado.propria = true; centralizar(); };
            img.onerror = () => mostrarAlerta('Não foi possível ler essa imagem. Tente outro arquivo.');
            img.src = leitor.result;
        };
        leitor.readAsDataURL(arquivo.files[0]);
    };

    let arrasto = null;
    tela.onpointerdown = (e) => { arrasto = { x: e.clientX, y: e.clientY }; tela.setPointerCapture(e.pointerId); };
    tela.onpointermove = (e) => {
        if (!arrasto) return;
        mover(e.clientX - arrasto.x, e.clientY - arrasto.y);
        arrasto = { x: e.clientX, y: e.clientY };
    };
    tela.onpointerup = tela.onpointercancel = () => { arrasto = null; };
    tela.onkeydown = (e) => {
        const passo = { ArrowLeft: [20, 0], ArrowRight: [-20, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key];
        if (passo) { e.preventDefault(); mover(...passo); }
    };

    return {
        /* Imagem final (800x400) ou null se o aluno não escolheu foto própria. */
        exportar() {
            if (!estado.propria) return null;
            const saida = document.createElement('canvas');
            saida.width = 800; saida.height = 400;
            pintar(saida);
            return saida.toDataURL('image/jpeg', 0.75);
        }
    };
}


/* ========== 4. PÁGINAS ========== */

function paginaIndex() {
    $('quadroComunicados').hidden = !comunicados().length;
    listaComunicados('comunicados', false);
    const secao = $('secao-novos-projetos');
    const desenhar = () => {
        const lista = listarPorStatus('publicado');
        secao.innerHTML = faixa('Edição Extra: Projetos da Comunidade', `${lista.length} ${lista.length === 1 ? 'Publicação' : 'Publicações'}`,
                '<a class="btn-mini ok" href="enviar.html">+ Enviar projeto</a><button type="button" class="btn-mini" id="btnEmbaralhar">↻ Embaralhar</button>') +
            (lista.length ? '<div id="mosaico"></div>' : '<p class="vazio-msg">Nenhum projeto publicado ainda. Cadastre-se e envie o seu!</p>');
        if (lista.length) preencherMosaico($('mosaico'), lista);
        $('btnEmbaralhar').onclick = desenhar;
    };
    $('btnLimpar').onclick = () => {
        if (confirm('Apagar todos os projetos para reiniciar a demonstração?')) { gravar(CH.projetos, []); desenhar(); }
    };
    desenhar();
    ativarParallaxFotos();
}

function paginaCategorias() {
    let categoria = new URLSearchParams(location.search).get('cat');
    if (categoria !== 'todos' && !CATEGORIAS[categoria]) categoria = 'todos';
    const todos = listarPorStatus('publicado').reverse();
    const desenhar = () => {
        const busca = $('busca').value.trim().toLowerCase();
        $('abas').innerHTML = [['todos', 'Todos'], ...Object.entries(CATEGORIAS)].map(([chave, nome]) => {
            const qtd = chave === 'todos' ? todos.length : todos.filter((p) => p.categoria === chave).length;
            return `<button type="button" class="btn-categoria ${chave === categoria ? 'ativa' : ''}" data-cat="${chave}">${nome} (${qtd})</button>`;
        }).join('');
        $('abas').querySelectorAll('button').forEach((b) => b.onclick = () => { categoria = b.dataset.cat; desenhar(); });
        const achados = todos.filter((p) => (categoria === 'todos' || p.categoria === categoria)
            && `${p.titulo} ${p.autores} ${p.descricao}`.toLowerCase().includes(busca));
        $('lista').innerHTML = achados.length ? grade(achados) : '<p class="vazio-msg">Nenhum projeto encontrado.</p>';
    };
    $('busca').oninput = desenhar;
    desenhar();
}

function paginaCadastro() {
    const params = new URLSearchParams(location.search);
    const formCadastro = $('formCadastro'), formLogin = $('formLogin');
    const avisos = { login: 'Entre ou crie uma conta para continuar.', coordenacao: 'Esta área é exclusiva da coordenação. Entre com uma conta de coordenação.' };
    const destinos = ['enviar.html', 'coordenacao.html', 'conta.html'];
    const proxima = destinos.includes(params.get('next')) ? params.get('next') : 'conta.html';

    function mostrarAba(aba) {
        formCadastro.style.display = aba === 'cadastro' ? 'block' : 'none';
        formLogin.style.display = aba === 'login' ? 'block' : 'none';
        $('abaCadastro').classList.toggle('ativa', aba === 'cadastro');
        $('abaLogin').classList.toggle('ativa', aba === 'login');
        $('alerta').style.display = 'none';
    }
    $('abaCadastro').onclick = () => mostrarAba('cadastro');
    $('abaLogin').onclick = () => mostrarAba('login');
    if (params.get('aviso') === 'coordenacao') mostrarAba('login');
    if (avisos[params.get('aviso')]) mostrarAlerta(avisos[params.get('aviso')]);

    const rotulosVinculo = { aluno: 'Curso / Turma', funcionario: 'Setor / Cargo', coordenacao: 'Setor / Cargo' };
    const perfil = () => formCadastro.querySelector('[name=perfil]:checked').value;
    const atualizarPerfil = () => {
        $('campoCoord').style.display = perfil() === 'coordenacao' ? 'block' : 'none';
        $('rotuloVinculo').textContent = rotulosVinculo[perfil()] + ':';
    };
    formCadastro.querySelectorAll('[name=perfil]').forEach((r) => r.onchange = atualizarPerfil);
    atualizarPerfil();

    formCadastro.onsubmit = (e) => {
        e.preventDefault();
        if (formCadastro.senha.value !== formCadastro.confirmar.value) return mostrarAlerta('As senhas não conferem.', formCadastro.confirmar);
        const r = cadastrar({
            nome: formCadastro.nome.value, email: formCadastro.email.value, perfil: perfil(), vinculo: formCadastro.vinculo.value,
            senha: formCadastro.senha.value, senhaCoord: formCadastro.senhaCoord.value
        });
        if (!r.ok) return mostrarAlerta(r.erro);
        mostrarModal('Cadastro concluído!', 'Sua conta já está ativa.', 'CONTINUAR', proxima);
    };
    formLogin.onsubmit = (e) => {
        e.preventDefault();
        const r = entrar(formLogin.email.value, formLogin.senha.value);
        if (!r.ok) return mostrarAlerta(r.erro);
        window.location.href = proxima;
    };
}

function paginaEnviar() {
    if (!exigirLogin()) return;
    const conta = contaLogada(), f = $('formProjeto'), ehAluno = perfilDe(conta) === 'aluno';
    $('enviandoComo').textContent = `Enviando como ${conta.nome} (${PERFIS[perfilDe(conta)]})`;
    f.autores.value = conta.nome;
    f.subinfo.value = conta.vinculo || '';

    // O professor responsável é obrigatório só para alunos.
    $('campoProfessor').hidden = !ehAluno;
    $('listaProfessores').innerHTML = nomesDeProfessores().map((n) => `<option value="${esc(n)}">`).join('');

    const editorFoto = criarEditorFoto();

    // [campo, contador, mínimo, máximo]
    const regras = [['titulo', 'contadorTitulo', 15, 65], ['descricao', 'contadorDescricao', 220, 420],
                    ['autores', 'contadorAutores', 5, 60], ['subinfo', 'contadorSub', 5, 50]];
    if (ehAluno) regras.push(['professor', 'contadorProfessor', 5, 60]);
    for (const [campo, contador, min, max] of regras) {
        f[campo].oninput = () => atualizarContador(f[campo], $(contador), min, max);
        atualizarContador(f[campo], $(contador), min, max);
    }

    f.onsubmit = (e) => {
        e.preventDefault();
        for (const [campo, , min, max] of regras) {
            const n = f[campo].value.replace(/\s+/g, ' ').trim().length;
            if (n < min || n > max) {
                const nome = f[campo].dataset.nome;
                return mostrarAlerta(n === 0 ? `Preencha o campo "${nome}".` : `"${nome}" precisa ter entre ${min} e ${max} caracteres (agora: ${n}).`, f[campo]);
            }
        }
        try {
            const p = enviarProjeto({
                titulo: f.titulo.value.trim(), autores: f.autores.value.trim(), subinfo: f.subinfo.value.trim(),
                descricao: f.descricao.value.trim(), categoria: f.categoria.value,
                professor: ehAluno ? f.professor.value : '', imagem: editorFoto.exportar()
            });
            const publicado = p.status === 'publicado';
            mostrarModal(publicado ? 'Extra! Matéria publicada!' : 'Matéria enviada!',
                publicado ? 'Seu projeto já está no mural da Capa do Dia.' : 'Seu projeto foi enviado para a coordenação, que vai analisar antes de publicar. Acompanhe em Minha Conta.',
                'CONTINUAR', publicado ? 'index.html' : 'conta.html');
        } catch (err) {
            mostrarAlerta(err.name === 'QuotaExceededError' ? 'Não foi possível salvar: o armazenamento do navegador está cheio. Tente sem foto.' : err.message);
        }
    };
}

function paginaConta() {
    if (!exigirLogin()) return;
    const c = contaLogada(), perfil = perfilDe(c);
    const meus = lerProjetos().filter((p) => p.autorEmail === c.email).reverse();
    $('conteudo').innerHTML = `
        <div class="cartao-conta"><span class="tag-categoria ${perfil}">${PERFIS[perfil]}</span><h2>${esc(c.nome)}</h2>
            <p>${esc(c.email)}${c.vinculo ? ' • ' + esc(c.vinculo) : ''}</p>
            <div class="acoes-card"><button class="btn-mini" id="btnSairConta">Sair</button><button class="btn-mini" id="btnExcluir">Excluir conta</button></div></div>
        ${faixa('Meus projetos', meus.length)}
        ${meus.length ? grade(meus, (p) => `<p class="status ${p.status}">${STATUS[p.status]}</p>`) : '<p class="vazio-msg">Você ainda não enviou projetos.</p>'}`;
    $('btnSairConta').onclick = sair;
    $('btnExcluir').onclick = () => {
        if (!confirm('Excluir sua conta? Seus projetos continuam no jornal.')) return;
        gravar(CH.contas, ler(CH.contas, []).filter((x) => x.email !== c.email));
        sair();
    };
}

function paginaCoordenacao() {
    if (!exigirLogin(['coordenacao'])) return;

    // Cada bloco (pendentes, publicados, recusados) mostra os projetos de um status com seus botões.
    function bloco(id, titulo, status, botoes, vazio) {
        const lista = listarPorStatus(status).reverse();
        const extra = (p) => `<p class="meta-autor">Enviado por ${esc(p.autorNome || '')} (${PERFIS[p.perfil] || 'Aluno'})</p><div class="acoes-card">${botoes(p)}</div>`;
        $(id).innerHTML = faixa(titulo, lista.length) + (lista.length ? grade(lista, extra) : `<p class="vazio-msg">${vazio}</p>`);
    }
    const desenhar = () => {
        $('metricas').innerHTML = Object.keys(STATUS)
            .map((s) => `<div class="card-metrica"><strong>${listarPorStatus(s).length}</strong><span>${STATUS[s]}</span></div>`).join('');
        bloco('filaPendentes', 'Aguardando análise', 'pendente',
            (p) => `<button class="btn-mini ok" data-id="${p.id}" data-st="publicado">Publicar</button><button class="btn-mini" data-id="${p.id}" data-st="recusado">Recusar</button>`,
            'Nenhum projeto aguardando análise.');
        bloco('listaPublicados', 'Publicados', 'publicado', (p) => `<button class="btn-mini" data-id="${p.id}" data-rem="1">Remover</button>`, 'Nada publicado ainda.');
        bloco('listaRecusados', 'Recusados', 'recusado', (p) => `<button class="btn-mini" data-id="${p.id}" data-st="pendente">Reanalisar</button>`, 'Nenhum projeto recusado.');
        document.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => { definirStatus(b.dataset.id, b.dataset.st); desenhar(); });
        document.querySelectorAll('[data-id][data-rem]').forEach((b) => b.onclick = () => {
            if (confirm('Remover este projeto do jornal?')) { removerProjeto(b.dataset.id); desenhar(); }
        });
    };
    desenhar();

    listaComunicados('listaComunicados', true);
    $('formComunicado').onsubmit = (e) => {
        e.preventDefault();
        const f = e.target;
        publicarComunicado(f.titulo.value.trim(), f.texto.value.trim());
        f.reset();
        listaComunicados('listaComunicados', true);
    };
}

const PAGINAS = { index: paginaIndex, categorias: paginaCategorias, cadastro: paginaCadastro, enviar: paginaEnviar, conta: paginaConta, coordenacao: paginaCoordenacao };

document.addEventListener('DOMContentLoaded', () => {
    montarTopo();
    const pagina = PAGINAS[document.body.dataset.pagina];
    if (pagina) pagina();
});
