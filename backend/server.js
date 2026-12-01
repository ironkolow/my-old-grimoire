require('dotenv').config();
const http = require('http');
const app = require('./app');

const port = process.env.PORT || 4000;
app.set('port', port);

const server = http.createServer(app);

server.on('listening', () => {
  console.log('Serveur en écoute sur le port ' + port);
});

server.on('error', (error) => {
  throw error;
});

server.listen(port);
