"use strict";

const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: true, methods: ["GET", "POST"] }
});
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));
app.get("/", function (req, res) {
    res.sendFile(path.join(__dirname, "index.html"));
});

io.on("connection", function (socket) {
    socket.on("dolaczDoCzatu", function (dane) {
        if (socket.data.login || !dane || typeof dane.login !== "string") return;

        const login = dane.login.trim().slice(0, 30);
        if (login.length < 2) return;

        socket.data.login = login;
        io.emit("komunikatSystemowy", {
            tresc: login + " dołączył do Radia Wolny Liw",
            czas: pobierzGodzine()
        });
        wyslijListeAktywnych();
    });

    socket.on("pobierzListeAktywnych", function () {
        wyslijListeAktywnych();
    });

    socket.on("wiadomosc", function (dane) {
        const autor = socket.data.login;
        if (!autor || !dane || typeof dane.tresc !== "string") return;

        const tresc = dane.tresc.trim().slice(0, 500);
        if (!tresc) return;

        io.emit("wiadomosc", {
            autor: autor,
            tresc: tresc,
            czas: pobierzGodzine()
        });
    });

    socket.on("disconnect", function () {
        const login = socket.data.login;
        if (login) {
            io.emit("komunikatSystemowy", {
                tresc: login + " opuścił Radio Wolny Liw",
                czas: pobierzGodzine()
            });
        }
        setTimeout(wyslijListeAktywnych, 50);
    });
});

function pobierzGodzine() {
    return new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
}

function wyslijListeAktywnych() {
    const aktywni = [];
    io.sockets.sockets.forEach(function (polaczenie) {
        if (typeof polaczenie.data.login === "string") aktywni.push(polaczenie.data.login);
    });

    const unikalni = Array.from(new Set(aktywni)).sort(function (a, b) {
        return a.localeCompare(b, "pl", { sensitivity: "base" });
    });
    io.emit("listaAktywnych", unikalni);
}

server.listen(PORT, function () {
    console.log("Radio Wolny Liw v1.9 działa: http://localhost:" + PORT);
});
