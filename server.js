const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const snmp = require('net-snmp');

const MIKROTIK_IP = "192.168.100.1";
const COMMUNITY = "public";
const PORT = 3000;

const OID_RX = "1.3.6.1.2.1.2.2.1.10.3";
const OID_TX = "1.3.6.1.2.1.2.2.1.16.3";


const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(express.static("public"));


const session = snmp.createSession(MIKROTIK_IP, COMMUNITY);

let prevRx = 0;
let prevTx = 0;
let prevTime = 0;

function lerTrafego() {
    const oids = [OID_RX, OID_TX];

    session.get(oids, function (error, varbinds) {
        if (error) {
            console.error("❌ Erro SNMP:", error.toString());
            io.emit("status", "Desconectado");
            return;
        }

        if (snmp.isVarbindError(varbinds[0])) {
            console.error("❌ Erro de OID:", snmp.varbindError(varbinds[0]));
            io.emit("status", "Desconectado");
            return;
        }

        io.emit("status", "Conectado");

        const currentRx = parseInt(varbinds[0].value);
        const currentTx = parseInt(varbinds[1].value);
        const currentTime = Date.now();

        if (prevTime !== 0) {
            const diff = (currentTime - prevTime) / 1000;

            let speedRx = ((currentRx - prevRx) * 8 / diff) / 1_000_000;
            let speedTx = ((currentTx - prevTx) * 8 / diff) / 1_000_000;

            if (speedRx < 0 || isNaN(speedRx)) speedRx = 0;
            if (speedTx < 0 || isNaN(speedTx)) speedTx = 0;

            io.emit("traffic_data", {
                timestamp: new Date().toLocaleTimeString("pt-BR"),
                rx: Number(speedRx.toFixed(2)),
                tx: Number(speedTx.toFixed(2)),
            });
        }

        prevRx = currentRx;
        prevTx = currentTx;
        prevTime = currentTime;
    });
}


setInterval(lerTrafego, 2000);

server.listen(PORT, () => {
    console.log(`✅ Servidor rodando em http://localhost:${PORT}`);
});
