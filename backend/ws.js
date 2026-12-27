const { WebSocketServer, WebSocket } = require('ws');

function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({
      tipo: 'CONEXAO',
      mensagem: 'Ligado às notificações em tempo real do AutoStand.',
      timestamp: new Date().toISOString(),
    }));
  });

  function broadcast(tipo, payload) {
    const mensagem = JSON.stringify({
      tipo,
      payload,
      timestamp: new Date().toISOString(),
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(mensagem);
      }
    }
  }

  return { wss, broadcast };
}

module.exports = { setupWebSocket };