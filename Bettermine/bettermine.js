// ==UserScript==
// @name         Bettermine
// @namespace    http://tampermonkey.net/
// @version      0.0.4
// @description  Melhorar Redmine
// @author       JackFowl
// @match        <add your server here>
// @icon         https://www.google.com/s2/favicons?sz=64&domain=redmine.org
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    const STORAGE_TRACKERS = "bettermine:trackers";
    const STORAGE_COPY_TRACKER = "bettermine:copyTracker";

    function readStore(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            console.error("[Bettermine] Falha ao ler configuração:", e);
            return fallback;
        }
    }

    function writeStore(key, value) {
        try {
            if (value === null || value === undefined) localStorage.removeItem(key);
            else localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error("[Bettermine] Falha ao salvar configuração:", e);
        }
    }

    function adjustStyle(){
        const style = document.createElement("style");
        style.id = "bettermine-styles";
        style.textContent = `
  .buttonLike {
    vertical-align: middle;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-right: 3px;
    margin-left: 3px;
    padding: 3px 8px;
    transition: border-color 50ms ease-in-out, background-color 50ms ease-in-out, color 50ms ease-in-out;
    border: 1px solid;
    border-radius: 3px;
    font-size: 14px;
    border-color: #eff0f4;
    background-color: #eff0f4;
    color: #212136;
    box-shadow: 0 0px 0;
  }

  .buttonLikeTool {
    margin: 0px;
  }

  .buttonLike .icon {
    display: block;
    line-height: 1;
    padding: 0px !important;
    margin: 0px !important;
  }

  .buttonLike .icon::before {
    margin: 0px !important;
  }

  .bettermine-config-fab {
    position: fixed;
    bottom: 12px;
    right: 12px;
    z-index: 9998;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid #eff0f4;
    border-radius: 50%;
    background-color: #eff0f4;
    color: #212136;
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
  }

  .bettermine-config-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, 0.4);
  }

  .bettermine-config-modal {
    width: 380px;
    max-width: 90vw;
    padding: 16px;
    border-radius: 6px;
    background-color: #fff;
    color: #212136;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  }

  .bettermine-config-modal h3 {
    margin: 0 0 12px;
  }

  .bettermine-config-modal label {
    display: block;
    margin-bottom: 4px;
    font-weight: bold;
  }

  .bettermine-config-modal select {
    width: 100%;
    margin-bottom: 8px;
  }

  .bettermine-config-modal .bettermine-hint {
    margin: 0 0 12px;
    font-size: 12px;
    color: #666;
  }

  .bettermine-config-modal .bettermine-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
`;
        document.head.appendChild(style);
    }

    function addCopyText(element, positionToBe, onClick){
        try {
            const icon = document.createElement("i");
            icon.className = "icon icon-copy";
            addActionButton(element, positionToBe, icon, onClick);
        } catch (e) {
            console.error(e);
        }
    }

    function addPasteTest(element, positionToBe, onClick){
        try {
            const icon = document.createElement("i");
            icon.className = "icon icon-meeting";
            addActionButton(element, positionToBe, icon, onClick, "buttonLikeTool");
        } catch (e) {
            console.error(e);
        }
    }

    function addActionButton(whereToEl, positionToBe, iconRef, onClick, extraClasses){
        if (!whereToEl) return;
        console.log(whereToEl);
        let position = positionToBe;
        if (!position) position = "afterend";

        let icon = iconRef;
        if (!icon)
        {
            icon = document.createElement("i");
            icon.style.fontSize = ".75em";
            icon.className = "fas fa-dot";
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "buttonLike";
        if (extraClasses) button.className = button.className + " " + extraClasses;
        button.onclick = onClick;
        button.appendChild(icon);
        const added = whereToEl.insertAdjacentElement(position, button);
        if (!added) console.warn("Element not added");
    }

    function getOwnText(element) {
        return Array.from(element.childNodes)
            .filter(node => node.nodeType === Node.TEXT_NODE)
            .map(node => node.textContent)
            .join("")
            .trim();
    }

    // Guarda as opções do select de tipo de demanda sempre que ele aparece na página
    function cacheTrackers() {
        const select = document.getElementById("issue_tracker_id");
        if (!select) return;
        const list = Array.from(select.options)
            .filter(option => option.value)
            .map(option => ({ value: option.value, text: option.textContent.trim() }));
        if (list.length) writeStore(STORAGE_TRACKERS, list);
    }

    function applyCopyTracker() {
        const wanted = readStore(STORAGE_COPY_TRACKER, null);
        if (!wanted) return;
        const select = document.getElementById("issue_tracker_id");
        if (!select) return;
        const options = Array.from(select.options);
        const option = options.find(o => o.textContent.trim() === wanted.text)
            || options.find(o => o.value === wanted.value);
        if (!option) {
            console.warn("[Bettermine] Tipo de demanda configurado não encontrado:", wanted);
            return;
        }
        if (select.value === option.value) return;
        select.value = option.value;
        // Dispara o change para o Redmine recarregar os campos do novo tipo
        select.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function openConfig() {
        if (document.getElementById("bettermine-config-overlay")) return;
        cacheTrackers();
        const trackers = readStore(STORAGE_TRACKERS, []);
        const current = readStore(STORAGE_COPY_TRACKER, null);

        const overlay = document.createElement("div");
        overlay.id = "bettermine-config-overlay";
        overlay.className = "bettermine-config-overlay";

        const modal = document.createElement("div");
        modal.className = "bettermine-config-modal";

        const title = document.createElement("h3");
        title.textContent = "Bettermine – Configuração";

        const label = document.createElement("label");
        label.htmlFor = "bettermine-copy-tracker";
        label.textContent = "Tipo de demanda ao copiar tarefa";

        const select = document.createElement("select");
        select.id = "bettermine-copy-tracker";

        const none = document.createElement("option");
        none.value = "";
        none.textContent = "(Manter o padrão do Redmine)";
        select.appendChild(none);

        trackers.forEach(tracker => {
            const option = document.createElement("option");
            option.value = tracker.value;
            option.textContent = tracker.text;
            if (current && (current.text === tracker.text || current.value === tracker.value)) {
                option.selected = true;
            }
            select.appendChild(option);
        });

        const hint = document.createElement("p");
        hint.className = "bettermine-hint";
        hint.textContent = trackers.length
            ? "Aplicado ao abrir a tela de cópia de uma tarefa."
            : "Nenhuma opção carregada. Abra uma tela de nova tarefa ou de cópia uma vez para listar os tipos.";

        const actions = document.createElement("div");
        actions.className = "bettermine-actions";

        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.textContent = "Cancelar";

        const save = document.createElement("button");
        save.type = "button";
        save.textContent = "Salvar";

        const close = () => overlay.remove();
        cancel.onclick = close;
        overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
        save.onclick = () => {
            const chosen = trackers.find(t => t.value === select.value);
            writeStore(STORAGE_COPY_TRACKER, chosen || null);
            close();
        };

        actions.append(cancel, save);
        modal.append(title, label, select, hint, actions);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
    }

    function addConfigButton() {
        const fab = document.createElement("button");
        fab.type = "button";
        fab.className = "bettermine-config-fab";
        fab.title = "Configurar Bettermine";
        fab.textContent = "⚙";
        fab.onclick = openConfig;
        document.body.appendChild(fab);
    }

    function repaginate(){
        adjustStyle();
        addConfigButton();
        cacheTrackers();
        const cardElement = document.querySelector(".subject h3");
        if (cardElement){
            const nome = getOwnText(cardElement);
            const onClick = function() {
                navigator.clipboard.writeText(nome)
                    .then(() => {
                        const original = this.innerHTML;
                        this.innerHTML = `<i class="icon icon-checked" style="font-size:.75em;background-color:'#eff0f4';border-color:'#eff0f4';color:'#212136';text-decoration:'none';"></i>`;
                        setTimeout(() => { this.innerHTML = original; }, 1000);
                    })
                    .catch(err => console.error("[Bettermine] Falha ao copiar:", err));
            };
            addCopyText(cardElement, "beforeend", onClick);
            document.title = nome;
        }
        const linkCopy = document.getElementById('link_copy');
        if (linkCopy) linkCopy.checked = false;
        const partes = window.location.pathname.split("/");
        const hasCopyAt = partes.indexOf("copy");
        if (hasCopyAt > 0){
            const copySubtask = document.getElementById('copy_subtasks');
            if (copySubtask) copySubtask.checked = false;
            const copyParentTask = document.getElementById('issue_parent_issue_id');
            if (copyParentTask) copyParentTask.value = partes[hasCopyAt - 1];
            applyCopyTracker();
        }
        document.querySelectorAll(".jstElements").forEach((bar) => {
            const lastSpacer = [... bar.querySelectorAll(".jstSpacer")].at(-1);
            const fieldSet = lastSpacer.closest("fieldset");
            if (fieldSet) {
                const textArea = fieldSet.querySelector("textarea");
                const onClick = function(){
                    textArea.value += `*Projeto*:
*Documentação*: https://hmlapi.angellira.com.br/*/docs
*Software*:
*Localização*:
>
*Testes*:
>
*Procedimento*:
>
*Resultado esperado*:
>
*Escopo de teste:*
> (  )Exclusivo Cliente Solicitante ( X )Reflete em outros clientes
*Implicações:*
> `;
                }
                if (lastSpacer) {
                    addPasteTest(lastSpacer, 'afterend', onClick);
                }
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", repaginate);
    } else {
        repaginate();
    }
})();
