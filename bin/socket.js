var socketIO = require('socket.io');
var os = require('os');

var io

const MAX_CLIENT = 2

module.exports.listen = (server) => {
    io = socketIO.listen(server);
    console.log('socket established')

    io.sockets.on('connection', function (socket) {
        console.log('socket connected')

        function log(room, message) {
            if(room) {
                socket.broadcast.to(room).emit('log', message);
            } else {
                socket.emit('log', array);
            }
            console.log(message);
        }

        socket.on('create', function () {
            const room = socket.id
            log(room, `create room : ${room}`);

            socket.join(room);
            socket.emit('created', room);            
        });

        socket.on('join', function (room) {
            log(room, `joined room : ${room}`);

            var myRoom = io.sockets.adapter.rooms[room] || {
                length: 0
            };
            var numClients = myRoom.length;

            log(room, `${room} has ${numClients} clients`);

            if (numClients == 0) {
                socket.join(room);
                socket.emit('created', room);
            } else if (numClients == 1) {
                socket.join(room);
                socket.emit('joined', room);
            } else {
                socket.emit('full', room);
            }
        });

        socket.on('ready', function (room) {
            log(room, `room is ready : ${room}`);
            socket.broadcast.to(room).emit('ready');
        });

        socket.on('candidate', function (event) {
            log(event.room, `candidate from user : ${socket.id} -> ${event.candidate}`);
            socket.broadcast.to(event.room).emit('candidate', event);
        });

        socket.on('offer', function (event) {
            log(event.room, `offer from user : ${socket.id}`);
            socket.broadcast.to(event.room).emit('offer', event.sdp);
        });

        socket.on('answer', function (event) {
            log(event.room, `answer from room : ${socket.id}`);
            socket.broadcast.to(event.room).emit('answer', event.sdp);
        });

        // // convenience function to log server messages on the client
        // function log() {
        //     var array = ['Message from server:'];
        //     array.push.apply(array, arguments);
        //     socket.emit('log', array);
        //     console.log(array.join(""));
        // }

        // socket.on('message', function (room, message) {
        //     log('Client said: ', message);
        //     io.sockets.in(room).emit('message', socket.id, message)
        // });

        // socket.on('create', function () {
        //     log('Received request to create');

        //     var room = socket.id

        //     socket.join(room);
        //     io.sockets.in(room).emit('created', room);
        //     log('Client ID ' + socket.id + ' created room ' + room);
        // });

        // socket.on('join', function (room) {
        //     log('Received request to create or join room ' + room);

        //     var clientsInRoom = io.sockets.adapter.rooms[room];
        //     var numClients = clientsInRoom ? Object.keys(clientsInRoom.sockets).length : 0;

        //     // check room exists
        //     if (clientsInRoom) {
        //         // check max client
        //         if (numClients <= MAX_CLIENT) {
        //             log('Client ID ' + socket.id + ' joined room ' + room);
        //             io.sockets.in(room).emit('join', room);
        //             socket.join(room);
        //             // socket.emit('joined', room, socket.id);
        //             io.sockets.in(room).emit('joined', socket.id, room);
        //             io.sockets.in(room).emit('ready');
        //         } else {
        //             socket.emit('full', room);
        //         }
        //     } else {
        //         socket.emit('not exist', room);
        //     }
        // });

        // socket.on('ipaddr', function () {
        //     var ifaces = os.networkInterfaces();
        //     for (var dev in ifaces) {
        //         ifaces[dev].forEach(function (details) {
        //             if (details.family === 'IPv4' && details.address !== '127.0.0.1') {
        //                 socket.emit('ipaddr', details.address);
        //             }
        //         });
        //     }
        // });

        // socket.on('bye', function () {
        //     console.log('received bye');
        // });
    });
}
