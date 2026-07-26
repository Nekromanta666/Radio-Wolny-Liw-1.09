"use strict";

document.addEventListener("DOMContentLoaded", function () {
    const formularzWiadomosci = document.getElementById("formularzWiadomosci");
    const listaWiadomosci = document.getElementById("wiadomosci");
    const poleWiadomosci = document.getElementById("poleWiadomosci");
    const nazwaUzytkownika = document.getElementById("nazwaUzytkownika");
    const przyciskWylogowania = document.getElementById("przyciskWylogowania");
    const listaAktywnych = document.getElementById("listaAktywnych");
    const licznikAktywnych = document.getElementById("licznikAktywnych");
    const przyciskEmoji = document.getElementById("przyciskEmoji");
    const panelEmoji = document.getElementById("panelEmoji");

    if (!formularzWiadomosci || !listaWiadomosci || !poleWiadomosci ||
        !nazwaUzytkownika || !przyciskWylogowania || !listaAktywnych ||
        !licznikAktywnych || !przyciskEmoji || !panelEmoji) {
        return;
    }

    const parametry = new URLSearchParams(window.location.search);
    const loginZAdresu = (parametry.get("login") || "").trim().slice(0, 30);

    if (loginZAdresu.length >= 2) {
        localStorage.setItem("radioWolnyLiwLogin", loginZAdresu);
        window.history.replaceState({}, document.title, "/chat.html");
    }

    const login = (localStorage.getItem("radioWolnyLiwLogin") || "").trim().slice(0, 30);

    if (login.length < 2) {
        window.location.replace("/");
        return;
    }

    nazwaUzytkownika.textContent = login;

    if (typeof window.io !== "function") {
        pokazKomunikatSystemowy("Nie udało się uruchomić połączenia z czatem.", "SYSTEM");
        listaAktywnych.innerHTML = '<li class="brak-aktywnych">Brak połączenia z serwerem</li>';
        return;
    }

    const socket = window.io({ transports: ["websocket", "polling"] });

    socket.on("connect", function () {
        socket.emit("dolaczDoCzatu", { login: login });
        socket.emit("pobierzListeAktywnych");
    });

    socket.on("connect_error", function () {
        pokazKomunikatSystemowy("Nie udało się połączyć z serwerem.", "SYSTEM");
        listaAktywnych.innerHTML = '<li class="brak-aktywnych">Brak połączenia z serwerem</li>';
    });

    socket.on("wiadomosc", function (wiadomosc) {
        if (!wiadomosc || typeof wiadomosc.autor !== "string" || typeof wiadomosc.tresc !== "string") {
            return;
        }

        const element = document.createElement("article");
        element.className = "wiadomosc";

        if (wiadomosc.autor === login) {
            element.classList.add("moja-wiadomosc");
        }

        const naglowek = document.createElement("div");
        naglowek.className = "autor-wiadomosci";

        const autor = document.createElement("strong");
        autor.textContent = wiadomosc.autor;

        const czas = document.createElement("span");
        czas.textContent = wiadomosc.czas || "";

        const tresc = document.createElement("p");
        tresc.textContent = wiadomosc.tresc;

        naglowek.appendChild(autor);
        naglowek.appendChild(czas);
        element.appendChild(naglowek);
        element.appendChild(tresc);
        listaWiadomosci.appendChild(element);
        listaWiadomosci.scrollTop = listaWiadomosci.scrollHeight;
    });

    socket.on("komunikatSystemowy", function (komunikat) {
        if (komunikat && typeof komunikat.tresc === "string") {
            pokazKomunikatSystemowy(komunikat.tresc, komunikat.czas || "");
        }
    });

    socket.on("listaAktywnych", function (uzytkownicy) {
        if (!Array.isArray(uzytkownicy)) {
            return;
        }

        listaAktywnych.innerHTML = "";
        licznikAktywnych.textContent = String(uzytkownicy.length);

        if (uzytkownicy.length === 0) {
            const pusty = document.createElement("li");
            pusty.className = "brak-aktywnych";
            pusty.textContent = "Brak aktywnych użytkowników";
            listaAktywnych.appendChild(pusty);
            return;
        }

        uzytkownicy.forEach(function (uzytkownik) {
            if (typeof uzytkownik !== "string") return;

            const element = document.createElement("li");
            element.className = "aktywny-uzytkownik";

            const lampka = document.createElement("span");
            lampka.className = "lampka-online";
            lampka.setAttribute("aria-hidden", "true");

            const nazwa = document.createElement("span");
            nazwa.textContent = uzytkownik === login ? uzytkownik + " (TY)" : uzytkownik;

            element.appendChild(lampka);
            element.appendChild(nazwa);
            listaAktywnych.appendChild(element);
        });
    });

    formularzWiadomosci.addEventListener("submit", function (event) {
        event.preventDefault();
        const tresc = poleWiadomosci.value.trim();

        if (!tresc || !socket.connected) {
            poleWiadomosci.focus();
            return;
        }

        socket.emit("wiadomosc", { tresc: tresc });
        poleWiadomosci.value = "";
        poleWiadomosci.focus();
    });

    przyciskWylogowania.addEventListener("click", function () {
        localStorage.removeItem("radioWolnyLiwLogin");
        socket.disconnect();
        window.location.replace("/");
    });

    przyciskEmoji.addEventListener("click", function () {
        const czyUkryty = panelEmoji.hidden;
        panelEmoji.hidden = !czyUkryty;
        przyciskEmoji.setAttribute("aria-expanded", String(czyUkryty));

        if (czyUkryty) {
            const pierwszaEmoji = panelEmoji.querySelector(".opcja-emoji");
            if (pierwszaEmoji) pierwszaEmoji.focus();
        }
    });

    panelEmoji.addEventListener("click", function (event) {
        const przycisk = event.target.closest(".opcja-emoji");
        if (!przycisk) return;

        const emoji = przycisk.dataset.emoji || "";
        const poczatek = poleWiadomosci.selectionStart ?? poleWiadomosci.value.length;
        const koniec = poleWiadomosci.selectionEnd ?? poleWiadomosci.value.length;
        const przed = poleWiadomosci.value.slice(0, poczatek);
        const po = poleWiadomosci.value.slice(koniec);

        poleWiadomosci.value = (przed + emoji + po).slice(0, 500);
        const nowaPozycja = Math.min(poczatek + emoji.length, poleWiadomosci.value.length);
        poleWiadomosci.focus();
        poleWiadomosci.setSelectionRange(nowaPozycja, nowaPozycja);
    });

    document.addEventListener("click", function (event) {
        if (!panelEmoji.hidden && !event.target.closest(".kontener-emoji")) {
            panelEmoji.hidden = true;
            przyciskEmoji.setAttribute("aria-expanded", "false");
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !panelEmoji.hidden) {
            panelEmoji.hidden = true;
            przyciskEmoji.setAttribute("aria-expanded", "false");
            przyciskEmoji.focus();
        }
    });

    function pokazKomunikatSystemowy(tresc, czas) {
        const element = document.createElement("div");
        element.className = "komunikat-systemowy";
        element.textContent = (czas ? "[" + czas + "] " : "") + "=== " + tresc + " ===";
        listaWiadomosci.appendChild(element);
        listaWiadomosci.scrollTop = listaWiadomosci.scrollHeight;
    }

    poleWiadomosci.focus();
});
