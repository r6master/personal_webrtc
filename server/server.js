#!/usr/bin/env node
// var os = require('os');

/**
 * Module dependencies.
 */
var app = require('../app');
// var debug = require('debug')('helloexpress:server');
var socket = require('./socket');
const config = require('../config/config');
const logger = require('./utils/logger')('server.js');

const ssl = require('./utils/ssl-config');

// // global variables
// const portNumber = 5555
// const sslPortNumber = 5556
// process.env.PORT = portNumber
// process.env.PORT_SSL = sslPortNumber

/**
 * Get port from environment and store in Express.
 */
var port = normalizePort(process.env.PORT || config.SERVER_PORT);
//var sslPort = normalizePort(process.env.PORT_SSL || config.SERVER_PORT_SSL);
app.set('port', port);
//app.set('port', sslPort);

// HTTP MODE
var http = require('http');
var https = require('https');

/**
 * Create HTTP server.
 */
var server = http.createServer(app);
var httpsServer = https.createServer(
  {
    key: ssl.privateKey,
    cert: ssl.certificate,
    passphrase: 'vivazinno'
  },app);

/**
 * Listen on provided port, on all network interfaces.
*/
var listner = server.listen(port, function() {
  logger.info('listening : ' + listner.address().port);
});

// var sslListner = httpsServer.listen(sslPort, function() {
//   logger.info('listening : ' + sslListner.address().port);
// });

/**
 * Listen on provided port, on all network interfaces.
 */
server.on('error', onError);
httpsServer.on('error', onError);

process.on('uncaughtException', err => {
  logger.error(err.message)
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
      logger.error(bind + ' requires elevated privileges');
      process.exit(1);
      break;
    case 'EADDRINUSE':
      logger.error(bind + ' is already in use');
      process.exit(1);
      break;
    default:
      throw error;
  }
}

//socket
socket.listen(server)
// socket.listen(httpsServer)