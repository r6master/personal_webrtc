#!/usr/bin/env node
var os = require('os');

/**
 * Module dependencies.
 */
var app = require('../app');
var debug = require('debug')('helloexpress:server');
var socket = require('./socket')

const sslConfig = require('../server_logic/ssl-config');

// global variables
const portNumber = 5555
const sslPortNumber = 5556
process.env.PORT = portNumber
process.env.PORT_SSL = sslPortNumber

/**
 * Get port from environment and store in Express.
 */
var port = normalizePort(process.env.PORT || '5555');
var sslPort = normalizePort(process.env.PORT_SSL || '5556');
app.set('port', port);
app.set('port', sslPort);

// HTTP MODE
var http = require('http');
var https = require('https');
const { config } = require('process');

/**
 * Create HTTP server.
 */
var server = http.createServer(app);
var httpsServer = https.createServer(
  {
    key: sslConfig.privateKey,
    cert: sslConfig.certificate,
    passphrase: 'darklord'
  },app);


/**
 * Get port from environment and store in Express.
 */
var port = normalizePort(process.env.PORT || '5555');

/**
 * Listen on provided port, on all network interfaces.
*/
var listner = server.listen(port, function() {
  console.log('listening : ' + listner.address().port);
});

var sslListner = httpsServer.listen(sslPort, function() {
  console.log('listening : ' + sslListner.address().port);
});

/**
 * Listen on provided port, on all network interfaces.
 */

server.on('error', onError);
server.on('listening', onListening);

process.on('uncaughtException', err => {
  console.log(err.message)
})

/**
 * Normalize a port into a number, string, or false.
 */

function normalizePort(val) {
  var port = parseInt(val, 10);

  if (isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

/**
 * Event listener for HTTP server "error" event.
 */

function onError(error) {
  if (error.syscall !== 'listen') {
    throw error;
  }

  var bind = typeof port === 'string'
    ? 'Pipe ' + port
    : 'Port ' + port;

  // handle specific listen errors with friendly messages
  switch (error.code) {
    case 'EACCES':
      console.error(bind + ' requires elevated privileges');
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(bind + ' is already in use');
      process.exit(1);
      break;
    default:
      throw error;
  }
}

/**
 * Event listener for HTTP server "listening" event.
 */

function onListening() {
  var addr = server.address();
  var bind = typeof addr === 'string'
    ? 'pipe ' + addr
    : 'port ' + addr.port;
  debug('Listening on ' + bind);
}


//socket
socket.listen(server)
socket.listen(httpsServer)