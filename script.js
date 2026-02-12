function carregarTema() {
            const temaSalvo = localStorage.getItem('temaPreferido') || 'light';
            document.documentElement.setAttribute('data-theme', temaSalvo);
            atualizarIconeTema(temaSalvo);
        }

        function toggleTheme() {
            const atual = document.documentElement.getAttribute('data-theme');
            const novo = atual === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', novo);
            localStorage.setItem('temaPreferido', novo);
            atualizarIconeTema(novo);
        }

        function atualizarIconeTema(tema) {
            const btn = document.querySelector('.theme-btn');
            btn.textContent = tema === 'light' ? '☀️' : '🌙';
        }

        let materias = (JSON.parse(localStorage.getItem('minhasMaterias')) || []).map(m => ({
            ...m,
            minimoExame: m.minimoExame !== undefined ? m.minimoExame : 40,
            desistiu: m.desistiu || false,
            notaExame: m.notaExame !== undefined ? m.notaExame : null,
            folderId: m.folderId || null
        }));
        let pastas = JSON.parse(localStorage.getItem('minhasPastas')) || [];
        let materiaAtualId = null;
        let pastaAtualId = null;

        window.addEventListener('load', () => {
            carregarTema();
            renderizarNav();
            irParaDashboard();
            
            const nav = document.getElementById('navContainer');
            nav.addEventListener('wheel', (evt) => {
                if (Math.abs(evt.deltaY) > Math.abs(evt.deltaX)) {
                    evt.preventDefault();
                    nav.scrollLeft += evt.deltaY;
                }
            });
        });

        function salvarDados() {
            localStorage.setItem('minhasMaterias', JSON.stringify(materias));
            localStorage.setItem('minhasPastas', JSON.stringify(pastas));
        }

        function limparTudo() {
            if(confirm("ATENÇÃO: Isso apagará TODAS as suas matérias, pastas e notas permanentemente.\n\nTem certeza absoluta?")) {
                if(confirm("Última chance: Todos os dados serão perdidos. Confirmar?")) {
                    localStorage.removeItem('minhasMaterias');
                    localStorage.removeItem('minhasPastas');
                    materias = [];
                    pastas = [];
                    location.reload();
                }
            }
        }

        function redistribuirPesosIgualmente(materia) {
            if (materia.pesosCustomizados) return;
            const qtd = materia.avaliacoes.length;
            if (qtd === 0) return;

            const total = 10000;
            const base = Math.floor(total / qtd);
            let resto = total % qtd;

            materia.avaliacoes.forEach(av => {
                let val = base;
                if (resto > 0) { val += 1; resto--; }
                av.peso = val / 100;
            });
        }

        // --- SISTEMA UNIFICADO DE DRAG AND DROP ---
        let dragSource = null;
        let dragType = null; 

        function handleDragStart(e) {
            if (e.target.tagName === 'INPUT') { e.preventDefault(); return; }

            dragSource = e.target.closest('.draggable-item');
            if (!dragSource) return;

            if (dragSource.classList.contains('grid-item') && !dragSource.classList.contains('active-drag')) {
                e.preventDefault();
                return;
            }

            dragType = dragSource.dataset.dragType;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/html', dragSource.innerHTML);
            dragSource.classList.add('dragging');
        }

        function handleDragOver(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            return false;
        }

        function handleDragEnter(e) {
            const target = e.target.closest('.draggable-item');
            if (target) {
                if (target.dataset.dragType === dragType || (dragType === 'materia-card' && target.dataset.dragType === 'folder-card')) {
                    target.style.transform = 'scale(1.02)';
                }
            }
        }

        function handleDragLeave(e) {
            const target = e.target.closest('.draggable-item');
            if (target) target.style.transform = '';
        }

        function handleDrop(e) {
            if (e.stopPropagation) e.stopPropagation();
            
            const dropTarget = e.target.closest('.draggable-item');
            
            if (dragSource) dragSource.classList.remove('dragging');
            if (dropTarget) dropTarget.style.transform = '';

            document.querySelectorAll('.active-drag').forEach(el => el.classList.remove('active-drag'));

            if (dragSource && dropTarget && dragSource !== dropTarget) {
                
                if (dragType === 'avaliacao' && dropTarget.dataset.dragType === 'avaliacao') {
                    const fromIndex = parseInt(dragSource.dataset.index);
                    const toIndex = parseInt(dropTarget.dataset.index);
                    const mat = materias.find(m => m.id === materiaAtualId);
                    const item = mat.avaliacoes.splice(fromIndex, 1)[0];
                    mat.avaliacoes.splice(toIndex, 0, item);
                    salvarDados();
                    carregarInterfaceMateria();
                } 
                else if (dragType === 'nav-tab' && dropTarget.dataset.dragType === 'nav-tab') {
                    const fromId = parseInt(dragSource.dataset.id);
                    const toId = parseInt(dropTarget.dataset.id);
                    const fromIndex = materias.findIndex(m => m.id === fromId);
                    const toIndex = materias.findIndex(m => m.id === toId);
                    const item = materias.splice(fromIndex, 1)[0];
                    materias.splice(toIndex, 0, item);
                    salvarDados();
                    renderizarNav();
                    if (materiaAtualId === null) renderizarDashboardGrid();
                }
                else if (dragType === 'materia-card') {
                    const matId = parseInt(dragSource.dataset.id);
                    
                    if (dropTarget.dataset.dragType === 'folder-card') {
                        const folderId = parseInt(dropTarget.dataset.id);
                        const mat = materias.find(m => m.id === matId);
                        if(mat) mat.folderId = folderId;
                        salvarDados();
                        renderizarDashboardGrid();
                    } else if (dropTarget.dataset.dragType === 'materia-card') {
                        const targetId = parseInt(dropTarget.dataset.id);
                        const fromIdx = materias.findIndex(m => m.id === matId);
                        const toIdx = materias.findIndex(m => m.id === targetId);
                        const item = materias.splice(fromIdx, 1)[0];
                        materias.splice(toIdx, 0, item);
                        salvarDados();
                        renderizarDashboardGrid();
                        renderizarNav();
                    }
                }
                else if (dragType === 'folder-card' && dropTarget.dataset.dragType === 'folder-card') {
                    const fId = parseInt(dragSource.dataset.id);
                    const targetId = parseInt(dropTarget.dataset.id);
                    const fromIdx = pastas.findIndex(p => p.id === fId);
                    const toIdx = pastas.findIndex(p => p.id === targetId);
                    const item = pastas.splice(fromIdx, 1)[0];
                    pastas.splice(toIdx, 0, item);
                    salvarDados();
                    renderizarDashboardGrid();
                }
            }
            return false;
        }

        function enableDrag(e) {
            const row = e.target.closest('.draggable-item');
            if (row) {
                row.setAttribute('draggable', 'true');
                row.classList.add('active-drag');
            }
        }

        function disableDrag(e) {
            const row = e.target.closest('.draggable-item');
            if (row) {
                row.setAttribute('draggable', 'false');
                row.classList.remove('active-drag');
            }
        }

        // --- SISTEMA DE PASTAS ---
        function criarNovaPasta() {
            let nome = prompt("Digite o nome da nova pasta (ex: 1º Semestre):", "Nova Pasta");
            if (nome) {
                pastas.push({ id: Date.now(), nome: nome });
                salvarDados();
                renderizarDashboardGrid();
            }
        }

        function renomearPasta(id, e) {
            e.stopPropagation();
            let p = pastas.find(x => x.id === id);
            let nome = prompt("Novo nome da pasta:", p.nome);
            if (nome) {
                p.nome = nome;
                salvarDados();
                renderizarDashboardGrid();
            }
        }

        function deletarPasta(id, e) {
            e.stopPropagation();
            if(confirm("Excluir esta pasta? Suas matérias NÃO serão apagadas (voltarão para a tela inicial).")) {
                materias.forEach(m => { if(m.folderId === id) m.folderId = null; });
                pastas = pastas.filter(x => x.id !== id);
                salvarDados();
                renderizarDashboardGrid();
            }
        }

        function abrirPasta(id) {
            pastaAtualId = id;
            renderizarDashboardGrid();
            renderizarNav(); // Atualiza abas para mostrar matérias da pasta
        }

        function removerDaPasta(matId, e) {
            e.stopPropagation();
            let mat = materias.find(m => m.id === matId);
            if(mat) mat.folderId = null;
            salvarDados();
            renderizarDashboardGrid();
        }

        function criarNovaMateria() {
            const novaMateria = {
                id: Date.now(),
                nome: "Nova Matéria",
                mediaAlvo: 70,
                minimoExame: 40,
                desistiu: false,
                pesosCustomizados: false,
                notaExame: null,
                folderId: pastaAtualId,
                avaliacoes: [{ nome: "P1", peso: 100, nota: null }]
            };
            materias.push(novaMateria);
            salvarDados();
            abrirMateria(novaMateria.id);
        }

        function renderizarNav() {
            const container = document.getElementById('navContainer');
            container.innerHTML = '';
            
            const btnDash = document.createElement('button');
            btnDash.className = `nav-btn ${materiaAtualId === null ? 'active' : ''}`;
            btnDash.innerHTML = 'Visão Geral';
            btnDash.onclick = () => { pastaAtualId = null; irParaDashboard(); }; // Reseta tudo
            container.appendChild(btnDash);

            let listaAbas = [];
            
            // Lógica de filtragem de abas
            if (materiaAtualId !== null) {
                // Se estiver dentro de uma matéria, mostra os "irmãos" da mesma pasta
                const matAtual = materias.find(m => m.id === materiaAtualId);
                if (matAtual && matAtual.folderId !== null) {
                    listaAbas = materias.filter(m => m.folderId === matAtual.folderId);
                } else {
                    // Matéria solta (sem pasta) -> Não mostra abas extras (conforme solicitado)
                    listaAbas = []; 
                }
            } else {
                // Se estiver no dashboard
                if (pastaAtualId !== null) {
                    // Dentro de uma pasta -> Mostra matérias dessa pasta
                    listaAbas = materias.filter(m => m.folderId === pastaAtualId);
                } else {
                    // Na raiz -> Não mostra abas (conforme solicitado)
                    listaAbas = [];
                }
            }

            listaAbas.forEach((mat) => {
                const btn = document.createElement('button');
                btn.className = `nav-btn draggable-item ${materiaAtualId === mat.id ? 'active' : ''}`;
                btn.innerHTML = mat.desistiu ? `<s style="opacity:0.6">${mat.nome || 'Sem Nome'}</s>` : (mat.nome || 'Sem Nome');
                btn.onclick = () => abrirMateria(mat.id);
                
                btn.setAttribute('draggable', true);
                btn.dataset.id = mat.id; 
                btn.dataset.dragType = 'nav-tab';
                
                btn.addEventListener('dragstart', handleDragStart);
                btn.addEventListener('dragover', handleDragOver);
                btn.addEventListener('drop', handleDrop);
                btn.addEventListener('dragenter', handleDragEnter);
                btn.addEventListener('dragleave', handleDragLeave);

                container.appendChild(btn);
            });
        }

        function irParaDashboard() {
            materiaAtualId = null;
            document.getElementById('view-dashboard').style.display = 'block';
            document.getElementById('view-materia').style.display = 'none';
            renderizarNav();
            renderizarDashboardGrid();
        }

        function abrirMateria(id) {
            materiaAtualId = id;
            document.getElementById('view-dashboard').style.display = 'none';
            document.getElementById('view-materia').style.display = 'block';
            renderizarNav();
            carregarInterfaceMateria();
        }
        
        function voltarParaAnterior() {
            const mat = materias.find(m => m.id === materiaAtualId);
            // Define o contexto de retorno baseado na localização da matéria
            if (mat && mat.folderId) {
                pastaAtualId = mat.folderId;
            } else {
                pastaAtualId = null;
            }
            materiaAtualId = null; // Fecha a matéria
            
            // Troca a view
            document.getElementById('view-materia').style.display = 'none';
            document.getElementById('view-dashboard').style.display = 'block';
            
            renderizarDashboardGrid();
            renderizarNav();
        }

        function renderizarDashboardGrid() {
            const grid = document.getElementById('dashboardGrid');
            const emptyState = document.getElementById('emptyState');
            const dangerZone = document.getElementById('dangerZone');
            const overviewSection = document.getElementById('overviewSection');
            const header = document.getElementById('dashboardHeader');
            
            grid.innerHTML = '';
            
            let listaExibicao = [];
            let isRoot = pastaAtualId === null;

            if (isRoot) {
                header.innerHTML = `
                    <h2 style="margin:0; font-size: 1.6em; color: var(--accent);">Visão Geral</h2>
                    <button onclick="criarNovaPasta()" class="btn-outline" style="width:auto; padding: 8px 15px; font-size: 0.9em;">➕ Nova Pasta</button>
                `;
                
                pastas.forEach((pasta) => {
                    const count = materias.filter(m => m.folderId === pasta.id).length;
                    const fCard = document.createElement('div');
                    fCard.className = 'folder-card draggable-item';
                    fCard.setAttribute('draggable', 'true');
                    fCard.dataset.dragType = 'folder-card';
                    fCard.dataset.id = pasta.id;
                    fCard.onclick = () => abrirPasta(pasta.id);

                    fCard.addEventListener('dragstart', handleDragStart);
                    fCard.addEventListener('dragover', handleDragOver);
                    fCard.addEventListener('drop', handleDrop);
                    fCard.addEventListener('dragenter', handleDragEnter);
                    fCard.addEventListener('dragleave', handleDragLeave);

                    fCard.innerHTML = `
                        <div class="folder-actions">
                            <button onclick="renomearPasta(${pasta.id}, event)" title="Renomear">✏️</button>
                            <button onclick="deletarPasta(${pasta.id}, event)" title="Deletar" style="color: var(--danger); font-weight: 800; font-family: sans-serif;">X</button>
                        </div>
                        <div style="font-size: 2.5em; margin-bottom: 5px;">📁</div>
                        <h3 style="font-size: 1.1em;">${pasta.nome}</h3>
                        <p style="color: var(--text-sec); font-size: 0.85em; font-weight:600;">${count} matérias</p>
                    `;
                    grid.appendChild(fCard);
                });

                listaExibicao = materias.filter(m => !m.folderId);
            } else {
                const pasta = pastas.find(p => p.id === pastaAtualId);
                if (!pasta) { pastaAtualId = null; renderizarDashboardGrid(); return; }
                
                header.innerHTML = `
                    <div style="display:flex; align-items:center; gap:10px;">
                        <button onclick="pastaAtualId=null; renderizarDashboardGrid(); renderizarNav();" class="btn-outline" style="width:auto; padding: 6px 12px; font-size: 0.9em;">&larr; Voltar</button>
                        <h2 style="margin:0; font-size: 1.4em; color: var(--accent);">📁 ${pasta.nome}</h2>
                    </div>
                `;
                listaExibicao = materias.filter(m => m.folderId === pastaAtualId);
            }

            atualizarVisaoGeral(isRoot ? materias : listaExibicao);

            if (pastas.length === 0 && materias.length === 0 && isRoot) { 
                emptyState.style.display = 'block'; 
                dangerZone.style.display = 'none';
                overviewSection.style.display = 'none';
                return; 
            }
            
            emptyState.style.display = 'none';
            dangerZone.style.display = 'block';
            
            if(listaExibicao.length > 0 || (pastas.length > 0 && isRoot)) {
                overviewSection.style.display = 'block';
            } else {
                overviewSection.style.display = 'none';
            }

            listaExibicao.forEach((mat) => {
                const dados = calcularSituacao(mat);
                let statusClass = 'status-atencao';
                let barColorVar = 'accent';
                
                if (mat.desistiu) {
                    statusClass = 'status-reprovado';
                } else if (dados.pesoPendente <= 0.01) {
                    if (dados.mediaAtual >= mat.mediaAlvo) statusClass = 'status-aprovado';
                    else if (dados.mediaAtual >= mat.minimoExame) {
                        if (mat.notaExame !== null) {
                            if (mat.notaExame >= dados.notaNecessariaExameFinal) statusClass = 'status-aprovado';
                            else statusClass = 'status-reprovado';
                        } else statusClass = 'status-exame';
                    } else statusClass = 'status-reprovado';
                } else {
                    if (dados.notaNecessariaExame > 100) statusClass = 'status-reprovado';
                    else if (dados.notaNecessaria <= 0) statusClass = 'status-aprovado';
                    else {
                        if (dados.notaNecessaria > 100 || dados.mediaAtual < mat.mediaAlvo) statusClass = 'status-atencao';
                        else statusClass = 'status-andamento';
                    }
                }

                if(statusClass === 'status-aprovado') barColorVar = 'success';
                else if(statusClass === 'status-reprovado') barColorVar = 'danger';
                else if(statusClass === 'status-exame') barColorVar = 'exam';
                else if(statusClass === 'status-atencao') barColorVar = 'warning';
                else if(statusClass === 'status-andamento') barColorVar = 'info';

                const card = document.createElement('div');
                card.className = `card materia-card draggable-item ${statusClass}`;
                card.onclick = () => abrirMateria(mat.id);
                
                card.setAttribute('draggable', true);
                card.dataset.id = mat.id; 
                card.dataset.dragType = 'materia-card';

                card.addEventListener('dragstart', handleDragStart);
                card.addEventListener('dragover', handleDragOver);
                card.addEventListener('drop', handleDrop);
                card.addEventListener('dragenter', handleDragEnter);
                card.addEventListener('dragleave', handleDragLeave);

                let nomeFormatado = mat.desistiu ? `<s style="opacity:0.6">${mat.nome}</s> <span style="font-size:0.6em; color:var(--danger)">(Desistiu)</span>` : mat.nome;
                let btnTirarPasta = !isRoot ? `<button class="btn-icon" style="position:absolute; top:10px; right:10px; font-size:1.1em; z-index:10;" onclick="removerDaPasta(${mat.id}, event)" title="Tirar da Pasta">X</button>` : '';

                card.innerHTML = `
                    ${btnTirarPasta}
                    <h3>${nomeFormatado}</h3>
                    <div class="card-stats">
                        <div class="stat-box">
                            <div class="stat-label">MÉDIA ATUAL</div>
                            <div class="stat-value">${Math.floor(dados.mediaAtual)}</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-label">PROGRESSO</div>
                            <div class="stat-value">${Math.ceil(dados.pesoRealizado)}%</div>
                        </div>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${(dados.pesoRealizado / dados.pesoTotal) * 100}%; background: var(--${barColorVar})"></div>
                    </div>
                `;
                grid.appendChild(card);
            });
        }

        function atualizarVisaoGeral(listaAtual) {
            let total = listaAtual.length;
            let aprovados = 0;
            let reprovados = 0;
            let risco = 0;
            let andamento = 0;
            let exame = 0;

            listaAtual.forEach(mat => {
                const dados = calcularSituacao(mat);
                
                if (mat.desistiu) {
                    reprovados++;
                } else if (dados.pesoPendente <= 0.01) {
                    if (dados.mediaAtual >= mat.mediaAlvo) {
                        aprovados++;
                    } else if (dados.mediaAtual >= mat.minimoExame) {
                        if (mat.notaExame !== null) {
                            if (mat.notaExame >= dados.notaNecessariaExameFinal) aprovados++;
                            else reprovados++;
                        } else {
                            exame++;
                        }
                    } else {
                        reprovados++;
                    }
                } else {
                    if (dados.notaNecessariaExame > 100) {
                        reprovados++;
                    } else if (dados.notaNecessaria <= 0) {
                        aprovados++;
                    } else if (dados.notaNecessaria > 100) {
                        risco++; 
                    } else {
                        if (dados.mediaAtual < mat.mediaAlvo) {
                            risco++;
                        } else {
                            andamento++;
                        }
                    }
                }
            });

            document.getElementById('ovTotal').textContent = total;
            document.getElementById('ovAprovado').textContent = aprovados;
            document.getElementById('ovReprovado').textContent = reprovados;
            document.getElementById('ovRisco').textContent = risco;
            document.getElementById('ovAndamento').textContent = andamento;
            document.getElementById('ovExame').textContent = exame;
        }

        function carregarInterfaceMateria() {
            const mat = materias.find(m => m.id === materiaAtualId);
            if (!mat) return;

            document.getElementById('inputNomeMateria').value = mat.nome;
            document.getElementById('inputMediaAlvo').value = mat.mediaAlvo;
            document.getElementById('inputMinimoExame').value = mat.minimoExame;
            document.getElementById('checkCustomPeso').checked = mat.pesosCustomizados;
            document.getElementById('checkDesistiu').checked = mat.desistiu;
            
            let nomeTitle = mat.desistiu ? `<s>${mat.nome || "Editar"}</s> <span style="font-size:0.6em; color:var(--danger)">(Desistiu)</span>` : (mat.nome || "Editar");
            document.getElementById('editMateriaTitle').innerHTML = nomeTitle;

            const header = document.getElementById('headerAvaliacoes');
            const lista = document.getElementById('listaAvaliacoes');
            const layoutClass = mat.pesosCustomizados ? 'layout-custom' : 'layout-auto';

            header.className = `grid-header ${layoutClass}`;
            header.innerHTML = `<span></span><span>AVALIAÇÃO</span>` + 
                             (mat.pesosCustomizados ? `<span>PESO (%)</span>` : '') + 
                             `<span>NOTA</span><span></span>`;

            lista.innerHTML = '';
            mat.avaliacoes.forEach((av, index) => {
                const div = document.createElement('div');
                div.className = `grid-item draggable-item ${layoutClass}`;
                
                div.setAttribute('draggable', 'false');
                div.dataset.index = index;
                div.dataset.dragType = 'avaliacao'; 

                div.addEventListener('dragstart', handleDragStart);
                div.addEventListener('dragover', handleDragOver);
                div.addEventListener('drop', handleDrop);
                div.addEventListener('dragenter', handleDragEnter);
                div.addEventListener('dragleave', handleDragLeave);
                div.addEventListener('dragend', disableDrag); 
                
                let html = `<div class="drag-handle" onmousedown="enableDrag(event)" onmouseup="disableDrag(event)" onmouseleave="disableDrag(event)">☰</div>
                            <input type="text" value="${av.nome}" placeholder="Nome" oninput="atualizarAvaliacao(${index}, 'nome', this.value)">`;
                
                if (mat.pesosCustomizados) {
                    html += `<input type="number" value="${av.peso}" placeholder="%" step="0.01" min="0" max="100" oninput="atualizarAvaliacao(${index}, 'peso', this.value)">`;
                }
                
                html += `<input type="number" inputmode="numeric" value="${av.nota === null ? '' : av.nota}" placeholder="-" 
                         onkeydown="if(['e', 'E', '+', '-', '.', ','].includes(event.key)) event.preventDefault();"
                         oninput="this.value = this.value.replace(/[^0-9]/g, ''); if(parseInt(this.value)>100)this.value=100; atualizarAvaliacao(${index}, 'nota', this.value)">
                         <button class="btn-icon" onclick="removerAvaliacao(${index})" title="Remover">X</button>`;
                
                div.innerHTML = html;
                lista.appendChild(div);
            });

            atualizarPainelResultado(mat);
        }

        function toggleCustomizacaoPeso(checked) {
            const mat = materias.find(m => m.id === materiaAtualId);
            mat.pesosCustomizados = checked;
            if (!checked) redistribuirPesosIgualmente(mat);
            salvarDados();
            carregarInterfaceMateria();
        }

        function toggleDesistencia(checked) {
            const mat = materias.find(m => m.id === materiaAtualId);
            mat.desistiu = checked;
            salvarDados();
            renderizarNav();
            carregarInterfaceMateria();
        }

        function atualizarDadosMateria() {
            const mat = materias.find(m => m.id === materiaAtualId);
            mat.nome = document.getElementById('inputNomeMateria').value;
            mat.mediaAlvo = parseInt(document.getElementById('inputMediaAlvo').value) || 0;
            mat.minimoExame = parseInt(document.getElementById('inputMinimoExame').value) || 0;
            salvarDados();
            renderizarNav();
            atualizarPainelResultado(mat);
        }

        function atualizarNotaExame(valor) {
            const mat = materias.find(m => m.id === materiaAtualId);
            let num = parseInt(valor);
            if (isNaN(num)) num = valor === '' ? null : 0;
            else {
                if (num < 0) num = 0;
                if (num > 100) num = 100;
            }
            mat.notaExame = num;
            salvarDados();
            atualizarPainelResultado(mat);
        }

        function atualizarAvaliacao(index, campo, valor) {
            const mat = materias.find(m => m.id === materiaAtualId);
            
            if (campo === 'peso') {
                let num = parseFloat(valor);
                if (isNaN(num)) num = valor === '' ? null : 0;
                else {
                    if (num < 0) num = 0;
                    if (num > 100) num = 100;
                    num = Math.round(num * 100) / 100;
                }
                mat.avaliacoes[index].peso = num === null ? 0 : num;
            } else if (campo === 'nota') {
                let num = parseInt(valor);
                if (isNaN(num)) num = valor === '' ? null : 0;
                else {
                    if (num < 0) num = 0;
                    if (num > 100) num = 100;
                }
                mat.avaliacoes[index].nota = num;
            } else {
                mat.avaliacoes[index].nome = valor;
            }

            salvarDados();
            atualizarPainelResultado(mat);
        }

        function adicionarAvaliacao() {
            const mat = materias.find(m => m.id === materiaAtualId);
            mat.avaliacoes.push({ nome: `P${mat.avaliacoes.length + 1}`, peso: 0, nota: null });
            redistribuirPesosIgualmente(mat);
            salvarDados();
            carregarInterfaceMateria();
        }

        function removerAvaliacao(index) {
            const mat = materias.find(m => m.id === materiaAtualId);
            mat.avaliacoes.splice(index, 1);
            redistribuirPesosIgualmente(mat);
            salvarDados();
            carregarInterfaceMateria();
        }

        function deletarMateriaAtual() {
            if(confirm("Deseja realmente excluir esta matéria?")) {
                materias = materias.filter(m => m.id !== materiaAtualId);
                salvarDados();
                irParaDashboard();
            }
        }

        function calcularSituacao(materia) {
            let somaPonderada = 0, pesoRealizado = 0, pesoPendente = 0;
            materia.avaliacoes.forEach(av => {
                let p = parseFloat(av.peso) || 0;
                if (av.nota !== null && av.nota !== "") {
                    somaPonderada += parseFloat(av.nota) * p;
                    pesoRealizado += p;
                } else { pesoPendente += p; }
            });
            const pesoTotal = pesoRealizado + pesoPendente;
            const mediaAtual = pesoRealizado > 0 ? (somaPonderada / pesoRealizado) : 0;
            let notaNecessaria = 0;
            let notaNecessariaExame = 0;
            let notaNecessariaExameFinal = 0;
            
            if (pesoPendente > 0) {
                notaNecessaria = ((materia.mediaAlvo * pesoTotal) - somaPonderada) / pesoPendente;
                notaNecessaria = Math.ceil(notaNecessaria); 
                
                notaNecessariaExame = ((materia.minimoExame * pesoTotal) - somaPonderada) / pesoPendente; // ainda tem q adicionar uma forma pro usuario alterar o calculo caso queira, mas por enquanto ta bom, nem sei se esse calculo ta cem porcento certo na vddkkkkk
                notaNecessariaExame = Math.max(0, Math.ceil(notaNecessariaExame)); 
            } else {
                let mediaFinalInteira = Math.floor(mediaAtual);
                if (mediaFinalInteira >= materia.minimoExame && mediaFinalInteira < materia.mediaAlvo) {
                    notaNecessariaExameFinal = Math.ceil(150 - (1.5 * mediaFinalInteira));
                }
            }
            
            return { 
                mediaAtual: Math.floor(mediaAtual), 
                pesoRealizado: Math.ceil(pesoRealizado), 
                pesoPendente, 
                pesoTotal, 
                notaNecessaria,
                notaNecessariaExame,
                notaNecessariaExameFinal
            };
        }

        function atualizarPainelResultado(mat) {
            const dados = calcularSituacao(mat);
            const div = document.getElementById('resultadoCalculo');
            const containerExame = document.getElementById('containerExame');
            const inputNotaExame = document.getElementById('inputNotaExame');
            const textoExameNecessario = document.getElementById('textoExameNecessario');
            
            let corStatus = 'var(--text-main)';
            let msg = '';
            let isExame = false;
            
            if (mat.desistiu) {
                corStatus = 'var(--danger)';
                msg = '<span style="color:var(--danger); font-weight:bold;">Você desistiu desta disciplina (Reprovado).</span>';
            } else if (dados.pesoPendente <= 0.01) {
                if (dados.mediaAtual >= mat.mediaAlvo) {
                    corStatus = 'var(--success)';
                    msg = '<span style="color:var(--success); font-weight:bold;">Parabéns! Meta atingida.</span>';
                } else if (dados.mediaAtual >= mat.minimoExame) {
                    isExame = true;
                    if (mat.notaExame !== null) {
                        if (mat.notaExame >= dados.notaNecessariaExameFinal) {
                            corStatus = 'var(--success)';
                            msg = `<span style="color:var(--success); font-weight:bold;">Aprovado no Exame Final!</span>`;
                        } else {
                            corStatus = 'var(--danger)';
                            msg = `<span style="color:var(--danger); font-weight:bold;">Reprovado no Exame Final.</span>`;
                        }
                    } else {
                        corStatus = 'var(--exam)';
                        msg = '<span style="color:var(--exam); font-weight:bold;">Você está de Exame Final.</span>';
                    }
                } else {
                    corStatus = 'var(--danger)';
                    msg = '<span style="color:var(--danger); font-weight:bold;">Média final insuficiente (Reprovado).</span>';
                }
            } else {
                if (dados.notaNecessariaExame > 100) {
                    corStatus = 'var(--danger)';
                    msg = `<span style="color:var(--danger); font-weight:bold;">Matematicamente impossível até para Exame (Necessário: ${dados.notaNecessariaExame}).</span>`;
                } else if (dados.notaNecessaria <= 0) {
                    corStatus = 'var(--success)';
                    msg = '<span style="color:var(--success); font-weight:bold;">Já aprovado matematicamente!</span>';
                } else if (dados.notaNecessaria > 100) {
                    corStatus = 'var(--exam)';
                    let listaPendentes = '';
                    mat.avaliacoes.forEach(av => {
                        if(av.nota === null || av.nota === "") {
                            listaPendentes += `<li style="margin-bottom:4px;">${av.nome}: <strong>${dados.notaNecessariaExame}</strong></li>`;
                        }
                    });
                    msg = `<p style="margin-bottom:8px; color: var(--danger); font-weight:bold;">Impossível atingir a média normal. Para ir a Exame, você precisa tirar nas próximas:</p>
                           <ul style="list-style:none; padding-left:0; color:var(--text-main); opacity:0.9;">${listaPendentes}</ul>`;
                } else {
                    corStatus = 'var(--accent)';
                    let listaPendentes = '';
                    mat.avaliacoes.forEach(av => {
                        if(av.nota === null || av.nota === "") {
                            listaPendentes += `<li style="margin-bottom:4px;">${av.nome}: <strong>${dados.notaNecessaria}</strong></li>`;
                        }
                    });
                    msg = `<p style="margin-bottom:8px; font-weight:bold;">Precisa tirar nas próximas para aprovação direta:</p>
                           <ul style="list-style:none; padding-left:0; color:var(--text-main); opacity:0.9;">${listaPendentes}</ul>`;
                }
            }

            if (isExame) {
                containerExame.style.display = 'block';
                textoExameNecessario.innerHTML = `Usando a fórmula ponderada, você precisa de <strong>${dados.notaNecessariaExameFinal}</strong> para aprovação.`;
                if (document.activeElement !== inputNotaExame) {
                    inputNotaExame.value = mat.notaExame !== null ? mat.notaExame : '';
                }
            } else {
                containerExame.style.display = 'none';
                if (mat.notaExame !== null) {
                    mat.notaExame = null;
                    salvarDados();
                }
            }

            div.innerHTML = `
                <div class="resultado-box">
                    <p style="color: var(--text-sec); font-size: 0.9em; margin-bottom: 5px;">STATUS ATUAL</p>
                    <div style="display:flex; justify-content:space-between; align-items:flex-end;">
                        <span style="font-size: 2.5em; font-weight: 800; color: ${corStatus}; line-height: 1;">${Math.floor(dados.mediaAtual)}</span>
                        <span style="font-size: 0.9em; opacity: 0.7;">Progresso: ${Math.ceil(dados.pesoRealizado)}%</span>
                    </div>
                    <div style="margin-top: 10px; font-size: 1.1em; color: var(--text-main);">${msg}</div>
                </div>
            `;
        }